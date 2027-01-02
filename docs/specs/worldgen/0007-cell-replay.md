# 0007 同一份插值输入的采集、回放与组件对照

## 实际行为

[单元插值](../../research/modules/worldgen/noise/README.md)在 NoiseChunk.selectCellYZ 读出八角。填充缓存时原版 Mth.lerp3 依次插 X、Y、Z。实验类 CellDensity.interpolate 复用竖边，输出顺序为 Y 从 7 到 0、X 和 Z 从 0 到 3。修改一个乘法也要通过完整世界逐点核对。已有 NBT 只保留方块和高度，无法还原决定密度的浮点输入。

## 需求

为[分层实验](../profiling/0004-worldgen-bench.md)提供第一条可重复使用的组件路径。真实游戏采集一次八角和原版输出。离线核对、JMH 与常驻 Forge 使用同一个候选方法。每次比较使用完全相同的输入。区分局部插值成本与整批生成延迟。

## 方案

### 一次采集，多次使用

```sh
./dev benchmark cells start
./dev benchmark cells capture
./dev benchmark cells compare
./dev benchmark cells reload
./dev benchmark cells compare
./dev benchmark cells stop
./dev benchmark cells replay
./dev benchmark cells micro
```

- tools/worldgen/cells.ts 通过 Console 在独立目录运行本机纯 Forge，用 smoke 安装和重映射的测试 JAR。每次 start 创建独立世界，只在显式 start 后常驻。组件控制台只在该进程注册。status、capture、compare、stop 不构建。实例目录和最近成功采集的路径按目标分别保存。重启、停服和采集失败都保留上次回放入口。处理命令时重新检查电源，停服不受限制。
- ServerTests 在组件模式登记 Forge 命令。capture 在服务器线程用主世界的生成器、RandomState 和固定 X、Z 调用 getBaseColumn。该路径只在临时 NoiseChunk 计算列。专用注入在 selectCellYZ 返回时读取实际插值器的八角，仅在采集线程、4×8×4 布局中取值。使用相隔 80 区块的四片区域，保留每列的全部高度。采集分支不安装到普通实验或正式模组。由 Mth.lerp3 给出每组 128 个参考值。采集结束解除引用，零样本报错。
- 文件 `cells.bin` 只写在本机实验目录，保存格式标记、世界种子、记录数和逐组八角、128 个原版输出。double 用原始位序列，角点顺序 000、100、010、110、001、101、011、111。回放默认读最近一次采集，允许显式选择文件。截断或版本不匹配报错，数值不同时给出样本、位置和两侧原始位。手工构造的边界用例只能验证算法。
- 游戏内 compare 复用同一组输入，对照真实 Mth.lerp3 和候选。方法热替换会让 JVM 重新编译候选。每次对照先交替预热两边至少 200 ms，再做四对 AB、BA 交替测量。每边连续执行 32 次，报告单次整组平均纳秒数、样本数与种子。计时只覆盖遍历、计算和输出写入。计时前逐位核对两种算法，每轮计时后检查结果，所有轮次复用同一套数组。

### 计算与工具的边界

`core/src/bench/java` 只含纯 Java 的 CellInterpolation、CellSamples 与离线入口。Forge 测试源码集也编译这批源文件，发布包只合并 core 主源码集。CellDensity 直接把八个 double 交给 `CellInterpolation.fill(..., double[] out)`，保留原有数组和运算顺序。样本对象只出现在采集和回放。更换加载器只需重新接游戏采集、命令和启动方式。

`./dev benchmark cells replay [文件]` 使用 core 独立工程编译运行，逐位核对后输出单元数和点数。微基准单独用 `core/src/jmh/java` 和 OpenJDK JMH 1.37，运行时及注解处理器限于该源码集。JMH 负责独立进程、预热、结果消费和统计，计时前读文件并核对，输出按整组操作计量。纯 Java 参考方法使用相同次序的标量公式，采集到的 Minecraft 原始输出是两种算法的核对依据。

`reload` 只编译共享插值方法，用本机专用调试端口和 jdb redefine 替换已加载的 CellInterpolation。该类只引用 JDK 类型，开发字节码与重映射后的符号一致。修改方法签名、注入点和类布局时重新 start。独立服退出后关闭调试端口，原开发服继续使用自己的端口。

## 暂缓事项

下一个组件需要具体热点和可重放的最小输入。会读写邻区的装饰和任务调度仍走独立世界。原生路径等批量接口出现后再加入同数据对照，计入数据准备与跨语言往返。

## 验收

1. 同一次启动连续采集与对照，真实输入非空。两种实现与采集时的原版逐位一致。热替换为有意改变一个点的实现时报告位置，恢复后重新预热，四对结果与独立 JMH 的快慢方向一致。确认未提交实验世界或采集数据。
2. 停服后仍可回放同一文件。用负数、零符号、不同高度、损坏记录和人为差异测试，错误返回非零且能定位。JMH 枚举能发现两种方法。仅在接电时执行正式计时。
3. 检查 gameTest 与离线入口使用相同的计算源码，游戏内调用不创建样本或八角临时数组。JMH 及采集工具不进入正式 JAR，普通 Forge 不注册组件命令。
