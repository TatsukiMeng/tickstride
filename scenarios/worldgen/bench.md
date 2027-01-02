# 世界生成实验怎么选

[测量约定](../../docs/specs/profiling/0004-worldgen-bench.md) · [固定区域](scheduler/README.md) · [配对实测与成本](bench-results.md) · [模块流程](../../docs/research/modules/worldgen/README.md)

先说清准备根据结果做什么决定。改公式时用同一份输入核对。准备保留候选时，才按相同的种子与实际模组组合做整批对照。涉及第三方时按[组件归属](../../docs/research/modules/README.md#怎样测出一个组件的价值)选择需要比较的两组。

## 地形插值的局部迭代

第一次接电后启动独立 Forge 组件服，采集同一种子下四个坐标的插值器角点和游戏原版输出。每次采集在本次实例目录写入 cells.bin。用 status 查看进程与输入路径。

```sh
./dev benchmark cells start
./dev benchmark cells capture
./dev benchmark cells compare
# 修改 CellInterpolation.fill 的方法体
./dev benchmark cells reload
./dev benchmark cells compare
./dev benchmark cells stop
```

compare 用同一批输入运行原版 Mth.lerp3 和批量实现。两边交替预热至少 200 ms，再按 AB、BA、AB、BA 测四对。每边执行 32 次，console.log 记录一次整组运算的平均纳秒数。逐位核对放在计时外。[插值实测](noise/README.md#插值回放与热替换)列出热替换前后与 JMH 的对照。

reload 使用组件服专用的本机调试端口 5006，只重定义 [CellInterpolation](../../core/src/bench/java/io/github/tatsukimeng/tickstride/bench/CellInterpolation.java)。若提示目标 JVM 尚未加载该类，先执行一次 compare 再 reload。改类结构、采集注入或游戏路径后重启组件服。

```sh
./dev benchmark cells replay
./dev benchmark cells list
./dev benchmark cells micro
```

replay 和 micro 可追加指定的 cells.bin 路径，默认使用本目标最近一次成功采集的文件。重启组件服后仍可离线使用这份输入。游戏内 compare 使用本次进程采集的数据。replay 检查每个单元的 128 个 double，差异按从零开始的样本号和位置报告。list 只列出 JMH 方法。micro 单独启动 JMH，标量和批量各一个独立 JVM，每个进程先在计时外读文件并核对，预热三次、测量五次，每次 300 ms，单位为微秒每整组。环境和 jmh.json 放在 `.local/reports/micro-cells-*/`。

改计算方法先 replay，通过后按需 micro。涉及游戏调用时用 compare，确定有价值后再测整批。输入格式见[插值回放约定](../../docs/specs/worldgen/0007-cell-replay.md)。Mac 使用电池时可回放、查看状态和停服。

## 单轮计时与诊断

```sh
./dev benchmark suite worldgen --timing --mode surface --sky
./dev benchmark suite worldgen --detail --mode surface --sky
./dev benchmark suite worldgen --verify-noise
./dev benchmark suite worldgen --verify-noise --reference "$REF" --mode surface --sky
```

第三条输出的目录作为第四条的 REF。实验均使用本机独立实例，首次安装见[开发指南](../../docs/development.md#gametest-与-mixin)。Mac 使用电池时不启动新实验。

| 要查什么 | 选择 | 每轮保留 |
| --- | --- | --- |
| 四批目标可 Tick 与外围 FULL 各要多久 | `--timing` | worldgen.json、environment.json、cost.json、report.md 和正常保存的世界 |
| 哪个阶段在等待或执行 | 省略 `--timing` | 额外保留 generation.jfr 和 144 个区块快照 |
| 装饰、矿脉、插值内部成本 | `--detail` | 在诊断轮加细分事件，之后用 [placements](features/README.md#离线分析顶层放置) 查询单个装饰类型 |
| 改动首次影响哪个阶段 | `--verify-noise`、`--verify-surface`、`--verify-carvers` | 目标区块快照中包含指定边界及后续核对需要的字段 |
| 随机输入或数值是否等价 | 对应算法加 `--audit` | 重放次数与命中结果，含水层单独用 `--aquifer check` |

预热和测量使用同一候选。worldgen.json 的 warmupNs 单列首批时间，readyNs 和 batchNs 分别记录后四批。地表派发用 warmupSurface、measuredSurface 核对。cost.json 用毫秒记录启动到就绪、停止和单轮总时间，总时间含实例准备与报告生成。诊断轮和计时轮各自比较。

对照 environment.json 的启动配置与 worldgen.json 的 evidence。报告只把四批中实际经过的分支标为命中。比如打开 cells 但密度函数不匹配，计时轮会保留原始结果并停止队列。标签、梯度和空气短路在纯计时中显示未采集，分别用 `--tags --audit`、`--gradient --audit` 和 `--aquifer check` 核对。标签、梯度、矿脉和放置的逐次核对量包含出生区与预热。各路径的[命中条件](../../docs/specs/profiling/0004-worldgen-bench.md#怎么确认候选实际执行)按组件列出。

## 离线逐格核对

已有诊断快照时，用 [diff](../../docs/specs/worldgen/0008-snapshot-diff.md) 比较相同种子、世界类型、模组版本和方块状态表的实验。Forge 1.20.1 使用原版主世界高度范围 Y = −64 至 319。命令通过 Gradle 在本机读取 NBT，无需开服。

```sh
./dev benchmark suite worldgen diff "$CANDIDATE" "$BASE"
./dev benchmark suite worldgen diff "$CANDIDATE" "$BASE" "$REPEAT1" "$REPEAT2"
```

第一个目录是候选，第二个是主基准。先看双方共同采集的阶段中，差异最早出现在哪里。再看最终方块。追加的目录是同一基准多次独立生成的结果。只有同一坐标出现过与候选相同的完整状态，才算复现。

`.local/reports/worldgen-diff-*/` 内，inputs.json 记录输入目录，summary.json 和 report.md 记录各字段覆盖范围与差异数。remaining.tsv 保留待查位置的世界坐标、主基准和候选的状态 ID。variable 为 true 表示基线自身在该位置出现过其他状态。复核案例见[流体更新](scheduler/variation.md)和[整合包容器](features/README.md#落幕曲整合包核对)。

## 整合包专项验证

```sh
./dev benchmark suite worldgen --pack closing-song --verify-noise
```

显式选择 [本机测试副本](../../docs/specs/testing/0001-modpack-instance.md)。从 run.sh 取得 Forge 参数文件，复用已安装的依赖和 EULA。新实验只复制 mods、config、defaultconfigs、kubejs、tacz、tlm_custom_pack、local 中存在的目录，使用独立世界及端口，堆 1–9 GiB，困难难度，允许飞行。涉及额外资源目录的包先核对来源。[远距装饰访问](../../docs/research/modules/worldgen/features/scheduling.md#整合包反例)可能让邻区的写入改变结果，包内保留原装饰调度。

## 预览、初筛和补测

先明确想保留的最小改善和主指标。下面只改变高空截断，左右两侧都显式保留结构高度裁剪、空气短路、单元计算与边界复用。先查看隐含依赖与启动总数，再做一对。预览、状态、完成后的恢复都无需 Java、Gradle 或服务器。

```sh
./dev benchmark suite worldgen pair --plan \
  --mode surface --aquifer air --edges --bands --vs --mode surface --sky --bands
./dev benchmark suite worldgen pair \
  --mode surface --aquifer air --edges --bands --vs --mode surface --sky --bands
# RUN 取第一次实际执行时打印的 worldgen-pair 目录
./dev benchmark suite worldgen status "$RUN"
./dev benchmark suite worldgen resume "$RUN" --pairs 3 --plan
./dev benchmark suite worldgen resume "$RUN" --pairs 3
```

`--vs` 左侧为 A，右侧为 B，种子、放大世界、整合包和共用开关在两侧分别指定。pair 的 `--plan`、`--pairs N`、`--reuse` 放在分隔符左侧。配对只用纯计时。测试 JAR 构建一次，和两侧的模组、配置副本一起留在 inputs 下。修改代码后需要新的 pair。

- 默认先跑 AB。若未命中或收益方向与热点分析不符，单独做诊断。值得继续时用 resume 补至至少三对，按 AB、BA、AB 交替顺序执行。每组一个独立进程。报告按两组中位数计算用时变化，另列逐对变化范围。用 status 可直接复算旧队列。
- 补跑前用 `resume "$RUN" --pairs 3 --plan` 看还需启动几次和预计用时。估算只取同队列完整对的平均成本。报告按每次写入进度时的累计用时计算 FULL 计时占比，计入构建、冻结、出生区和失败重跑，扣除暂停时间。出生区准备成本见 spawn 目录的 cost.json。
- 默认每轮从空世界开始。模组与配置完全相同、反复生成出生区占用明显时加 `--reuse`。首次额外启动一次独立服，保存只含出生区的世界。每轮复制这份快照，避免使用已经生成目标区域的存档。
- 同一工作区的世界生成实验串行执行。切到电池时让当前进程保存并退出，下一次启动前停止。Ctrl+C、区块任务报错或未确认保存也会停止队列。queue.json 记录进度，report.md 只统计完整对，原始目录按轮保留。恢复时重做被打断的一对。
- 只要一个候选影响同一项工作，就比较加入前后。组合定型后从完整组合中移除一个组件，测它还能贡献多少。开关展开后等效的两组直接拒绝。
