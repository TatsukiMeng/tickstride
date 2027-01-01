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

## 矿脉对照 · 2027-01-01

沿用[噪声实验的机器、种子和四批区域](../noise/README.md#边界列与插值对照--2027-01-01)。每组取三次独立进程的中位数。FEATURES 覆盖取所有阶段事件的时间并集。原始报告在 `.local/reports/worldgen-<后缀>/`。

| 组合 | 目标可 Tick 合计 s | 含外围 FULL 合计 s | FEATURES 覆盖 s | 目录后缀 |
| --- | ---: | ---: | ---: | --- |
| 纯 Forge | 8.110 | 10.387 | 1.675 | 2Tsmys oN42uw 1jf37A |
| 加 veins | 7.865 | 10.142 | 1.434 | m6iGZH SaXy5V 66tT5d |
| ModernFix 5.29.2、Noise Boost 1.2.2、surface、air | 4.123 | 5.203 | 1.657 | yEXs5y TaV311 2kDCFg |
| 加 veins | 4.163 | 5.447 | 1.587 | eUhCV7 TvXyO0 GqnCcN |
| C2ME Forge 0.2.0-forge.9.9.6 | 4.457 | 4.714 | 2.431 | 4nEu8G qGAFmy S9aQRo |
| 加 veins | 4.428 | 4.598 | 2.396 | WYMjuu xoOAzR BsUSFW |

纯 Forge 的 FEATURES 覆盖缩短 14.4%，FULL 缩短 2.4%。Noise Boost 组合的 FULL 增加 4.7%。矿脉优化保留为独立实验项。

C2ME 关闭 allowThreadedFeatures 后实际装饰峰值为 1，仍有 33,309 个方块状态与纯 Forge 不同（rbxF8I）。分别关闭 optimizeAquifer 或 cellProofs 时峰值均为 5（LuO9ps、pACOM4）。三轮在地表、雕刻和更早的噪声边界均与纯 Forge 一致。

## 落幕曲整合包核对

1.6.8 独立副本使用 Forge 47.4.0、ModernFix 5.21.0、Noise Boost 1.2.2，堆 1–9 GiB。沿用包内模组、配置、脚本和数据包，加入重映射的测试 JAR，在新世界执行相同四批区域。保留原装饰调度，原因见[跨区访问](../../../docs/research/modules/worldgen/features/scheduling.md#整合包反例)。

基准 WgXtJA 的 576 次装饰合计 3,135 ms。其中随机选择器 1,078 ms，矿脉 691 ms，结构 599 ms。核对轮 TE5Q25 开启 surface、sky、bands、columns、heights、gradient、veins、flora，叠加 audit、detail 和 verify-noise。对照原修饰器逐步重放，计数包含出生区与预热。

| 核对环境 | 空链调用 | 四步以外的非空链 | 逐步核对 | 后缀 |
| --- | ---: | ---: | ---: | --- |
| 纯 Forge，veins、flora | 2,926 | 175,959 | 1,464,428 | SSVXfV |
| ModernFix 和 Noise Boost 组合 | 3,097 | 175,975 | 1,464,376 | geFEZV |
| 落幕曲 | 44,999 | 1,470,532 | 6,349,591 | TE5Q25 |

三轮均通过分支、候选位置与随机输入核对。落幕曲同轮还重放了 102,213 条矿脉、9,152,523 个候选位置。[地形与结构快照](../noise/README.md#高空与结构选址核对)一致。装饰后，第二份基准 AcJpkR 有 16,859 处方块状态差异、33 个区块的方块实体不同，组合轮有 19,743 处、31 个区块。差异最多的是滴水石、石头和树叶。区分组合引入的变化需按[同坐标复核](../scheduler/variation.md)比较多轮结果。
