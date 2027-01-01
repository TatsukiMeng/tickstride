# 生成调度对照 · 2027-01-01

Minecraft 1.20.1，Forge 47.4.32，Temurin 17.0.21.1，macOS ARM64，Apple M4，10 个逻辑处理器，JVM 堆 1–4 GiB。种子 20261231，默认主世界，视距与模拟距离均为 4。每组使用 3 个独立 JVM，使用 `c9ccc4f` 开发期间的测试工具，前几轮尚未加入地表快照选项，性能轮统一关闭该选项。每轮预热一批，再测四批。按[实验方法](README.md)比较[三种调度改动](../../../docs/research/modules/worldgen/scheduler/README.md)和[上游实现](../../../docs/research/modules/worldgen/scheduler/upstream.md)。

## 等待多久

每轮新建世界。每格的三个数依次是三轮四批合计的秒数。降幅取两组各自的中位数，正值表示耗时下降。目标区合计 144 个区块，含外围合计 400 个区块。

| 组合 | 目标可 Tick (s) | 降幅 | 含外围 FULL (s) | 降幅 |
| --- | --- | ---: | --- | ---: |
| Forge | 6.029 / 6.907 / 7.065 | — | 7.744 / 8.836 / 9.090 | — |
| C2MEF 默认 | 5.345 / 5.765 / 5.846 | +16.5% | 6.995 / 7.544 / 7.645 | +14.6% |
| C2MEF 开启并行生成 | 9.081 / 9.160 / 9.285 | -32.6% | 9.081 / 9.203 / 9.285 | -4.1% |
| ChunkOpt + Architectury | 5.722 / 5.622 / 5.825 | +17.2% | 5.885 / 5.747 / 6.039 | +33.4% |
| Noisium | 6.569 / 6.867 / 6.942 | +0.6% | 8.389 / 8.794 / 9.093 | +0.5% |
| Tickstride direct | 6.672 / 7.025 / 7.220 | -1.7% | 8.544 / 9.191 / 9.193 | -4.0% |
| Tickstride surface | 5.289 / 5.618 / 5.325 | +22.9% | 6.449 / 6.895 / 6.643 | +24.8% |
| Tickstride both | 5.157 / 5.335 / 5.392 | +22.8% | 6.500 / 6.501 / 6.745 | +26.4% |

## 时间花在哪里

每轮记录 784 次 NOISE 和 784 次 SURFACE，按最近秩计算各轮分位数，再取三轮中位数，单位为毫秒。后台执行包含 Runnable 内部的续体。阶段时间包含异步等待。

| 组合 | 后台填充 P50 | 释放排队 P95 | NOISE P95 | SURFACE P95 |
| --- | ---: | ---: | ---: | ---: |
| Forge | 21.04 | 26.1165 | 49.41 | 7.16 |
| C2MEF 默认 | 15.89 | 21.8714 | 41.86 | 5.83 |
| C2MEF 开启并行生成 | 11.88 | 0.0015 | 493.02 | 484.55 |
| ChunkOpt + Architectury | 48.31 | 194.3412 | 568.79 | 334.11 |
| Noisium | 21.35 | 27.4242 | 51.17 | 6.65 |
| Tickstride direct | 22.47 | 0.0039 | 33.38 | 7.10 |
| Tickstride surface | 23.89 | 13.5863 | 48.35 | 21.95 |
| Tickstride both | 23.44 | 0.0043 | 39.61 | 17.38 |

Forge 三轮释放等待与地表任务重叠的比例依次为 78.7%、69.4%、79.2%。

## 最终世界内容

以 Forge 第一轮为参照。每组逐轮列出 144 个目标区块内不同的方块位置数，以及各字段不同的区块数。Forge 一行只列另两轮。方块实体按序列化 NBT 比较。

| 组合 | 方块位置 | 群系 | 高度图 | 结构 | 方块实体 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Forge | 15,999 / 14,927 | 0 / 0 | 35 / 42 | 0 / 0 | 0 / 0 |
| C2MEF 默认 | 32,672 / 32,740 / 36,481 | 0 / 0 / 0 | 33 / 34 / 39 | 0 / 0 / 0 | 0 / 0 / 0 |
| C2MEF 开启并行生成 | 51,788 / 50,977 / 49,040 | 0 / 0 / 0 | 64 / 58 / 68 | 0 / 0 / 0 | 0 / 2 / 0 |
| ChunkOpt + Architectury | 32,219 / 32,480 / 33,430 | 0 / 0 / 0 | 61 / 52 / 48 | 0 / 0 / 0 | 0 / 0 / 0 |
| Noisium | 13,840 / 19,015 / 16,795 | 4 / 4 / 4 | 37 / 43 / 45 | 0 / 0 / 0 | 0 / 2 / 2 |
| Tickstride direct | 15,711 / 16,469 / 23,099 | 0 / 0 / 0 | 27 / 35 / 45 | 0 / 0 / 0 | 0 / 0 / 0 |
| Tickstride surface | 18,481 / 17,809 / 11,733 | 0 / 0 / 0 | 44 / 48 / 28 | 0 / 0 / 0 | 2 / 0 / 0 |
| Tickstride both | 16,841 / 17,043 / 17,057 | 0 / 0 / 0 | 38 / 40 / 42 | 0 / 0 / 0 | 0 / 0 / 0 |

## 方案取舍

继续研究 **surface**，保留原释放路径。地表并行使目标区可 Tick 的三轮中位耗时从 6.907 s 降至 5.325 s。单独使用 direct 时，回调排队几乎消失，但目标区仍接近 Forge。两项叠加的目标耗时为 5.335 s，比 surface 多 10 ms，且会改变释放后续体的运行线程。

比较上游时要看两个终点。ChunkOpt 在外围 FULL 上更快，代价是后台任务与回调的长尾。C2MEF 默认关闭并行生成，单独打开后在本机默认并行度 2 下变慢。Noisium 三轮各有 4 个区块的群系快照与 Forge 第一轮不同，复测时应先定位这些坐标。

## 地表边界与后续变化

用 `--verify-surface` 另开独立世界，在 `buildSurface` 返回时比较 144 个目标区块，每组共 14,155,776 个方块位置。地表复制轮次只用于比对结果。

| 组合 | 目录后缀 | 地表方块差异数 | 最终方块差异数 | 结构 NBT 差异区块 |
| --- | --- | ---: | ---: | ---: |
| Forge | iBpgKA | 基准 | 基准 | 基准 |
| direct | z7rS84 | 0 | 18,712 | 0 |
| surface | EhpWJ8 | 0 | 12,447 | 0 |
| both | TwNTDj | 0 | 13,771 | 0 |

三轮性能实验中，先排除 Forge 自身发生变化的 20,743 个位置，再取每组各轮相对首轮 Forge 的差异位置交集。surface 留下 1,707 处，both 留下 999 处。地表核对轮还发现 surface 和 both 的洞穴蜘蛛刷怪笼相对 Forge 移动了 4 格。

[补跑四轮 Forge 并重载存档](variation.md)后，surface 的 1,707 处差异可归为基线波动、树叶属性和流体更新进度。纯 Forge 也出现过刷怪笼的两个落点。继续研究 surface，跨种子对照优先看资源产量和跨区结构放置。

## 存档重载

复制地表核对轮的已保存世界，用原调度重新加载相同目标，再与该世界停服前的快照比较。重载目录沿用原后缀并追加 `-reload`。

| 世界 | 不同的方块位置 | 涉及区块 | 涉及方块 |
| --- | ---: | ---: | --- |
| Forge | 165 | 16 | 空气、水、熔岩、沙砾 |
| surface | 144 | 12 | 空气、水、熔岩、沙砾 |
| both | 146 | 14 | 空气、水、熔岩、气泡柱 |

三组的群系、高度图、方块实体一致。三组各有四个区块的结构 NBT 不同，逐项检查均为 `References.minecraft:mineshaft` 中两个位置的顺序互换，引用集合相同。

## 原始记录

本机目录为 `.local/reports/worldgen-<后缀>/`，每次保留 `generation.jfr`、`worldgen.json`、控制台日志和按区块保存的 NBT。下表后缀与上表轮次一一对应。各组按不同顺序串行运行。

| 组合 | 实验目录后缀 |
| --- | --- |
| Forge | 1Enpm1、nGnPcc、z0SccT |
| C2MEF 默认 | Zm7KSk、wQ8eKe、e4CPVm |
| C2MEF 开启并行生成 | hoZtej、Bfk6QJ、o2i1gw |
| ChunkOpt + Architectury | UKuX6j、CVqPod、uCFQM3 |
| Noisium | 7CCMzC、NCrTBt、C9vyVs |
| Tickstride direct | 5yJeuK、h9mQfn、PaARf7 |
| Tickstride surface | XZEKqE、cHUeUq、rSt5ir |
| Tickstride both | YEfWe6、tUL6ZE、pcJhx6 |

执行顺序为 forge、c2mef、chunkopt、noisium、parallel、forge、surface、both、direct、chunkopt、surface、forge、c2mef、both、parallel、noisium、direct、both、noisium、parallel、surface、c2mef、direct、chunkopt。parallel 表示 C2MEF 开启并行生成。
