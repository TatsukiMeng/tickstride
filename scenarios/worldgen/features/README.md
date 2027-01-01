# 逐项测量装饰成本

[装饰流程](../../../docs/research/modules/worldgen/features/README.md) · [矿脉](../../../docs/research/modules/worldgen/features/ore.md) · [固定区域](../scheduler/README.md)

运行 `./dev benchmark suite worldgen --detail`，用相同参数去掉 `--detail` 再测整批交付。探针只装在诊断轮。测第三方时追加本机 JAR 和依赖。

- `tickstride.Decoration` 从进入 applyBiomeDecoration 到返回。按执行区间的并集与峰值看实际并行，和包含排队的 FEATURES 状态事件对照。
- `tickstride.Placement` 每次顶层 placeWithBiomeCheck 或结构起点 placeInChunk 记录一条，保留区块 X、Z、注册名、类型和经过的纳秒数。树木选择器下的具体树种计入上层选择器。结构放置返回 void，成功数留空。
- 随机抽取数是调用前后 WorldgenRandom.getCount 的差。候选越界、群系过滤和放置失败也可能消耗随机数。比较同一坐标的同一注册名时还要核对该次调用前的世界内容。

`report.md` 按类型汇总，列出累计成本最高的 20 个注册名。要按区块追踪一次放置，在结果目录执行以下命令。

```sh
"$JAVA_HOME/bin/jfr" print --events tickstride.Placement generation.jfr
```

## 标签复用

用 `--tags` 在原版 TagMatchTest 上按标签集合身份复用一次成功与一次失败。加 `--audit` 时，每次命中后仍调用原判断，输出核对数和命中数。计数从该独立进程第一次调用开始，包含出生点与预热。该开关只用于核对，计时用 `--tags` 单独运行。

## 矿脉重放

先用 `--veins --audit` 核对原版访问、替换和返回值，再用 `--veins --verify-noise --reference "$REF"` 运行实际写入。REF 的建立见[噪声对照](../noise/README.md)。统计包含出生点和预热。计时轮只保留 `--veins`。

`--placement --audit` 在同一 JVM 中把每次候选的随机位重放给原版四步放置链。核对次数包含出生区与预热。对照原版时按注册名检查 `--detail` 统计的调用和随机抽取，位置相同但写入不同的情况再用矿脉重放定位。

## 相邻区块的依赖

先用 `--reach` 统计 WorldGenRegion 成功取得的区块，报告按请求状态与切比雪夫距离分组，控制台记录首次越过邻圈的 EMPTY 请求。见[整合包反例](../../../docs/research/modules/worldgen/features/scheduling.md#整合包反例)。

在独立 Forge 主世界运行。基线不带 `--decoration`，`serial` 把装饰移出邮箱并保持串行，`local` 允许互不相交的装饰并行。两者都保留与光照的依赖。核对时各自追加 `--verify-noise --reference "$REF" --detail --reach`，计时关闭这些开关。

```sh
./dev benchmark suite worldgen --mode surface --sky
./dev benchmark suite worldgen --mode surface --sky --decoration serial
./dev benchmark suite worldgen --mode surface --sky --decoration local
```

## 嵌套放置

`--flora` 包含 `--placement`。单测嵌套路径的增量时，以只开 `--placement` 的相同组合为对照。核对轮在每次重复、过滤、偏移和高度选择后重放该步，记录空链次数和实际核对步数。高斯随机数的处理见[植被与嵌套放置](../../../docs/research/modules/worldgen/features/vegetation.md)。

```sh
./dev benchmark suite worldgen --flora --audit --verify-noise --reference "$REF"
./dev benchmark suite worldgen --placement --reference "$REF"
./dev benchmark suite worldgen --flora --reference "$REF"
```
