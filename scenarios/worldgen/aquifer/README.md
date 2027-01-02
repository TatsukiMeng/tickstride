# 高空含水层判定 · 2027-01-01

[九点上界推导](../../../docs/research/modules/worldgen/aquifer/README.md) · [行为约定](../../../docs/specs/worldgen/0003-aquifer-air.md) · [实验负载](../scheduler/README.md)

**保留高空短路，和 Noise Boost 一起工作。** 单独在 Forge 上启用 air，目标可 Tick 的中位耗时降低 11.2%。在 ModernFix 与地表并行上降低 13.2%。再带上 Noise Boost 时，开启 air 仍能把后台填充 P50 从 16.933 ms 降至 11.606 ms，目标可 Tick 从 4.358 s 降至 4.025 s。

## 怎么复测

Minecraft 1.20.1，Forge 47.4.32，Apple M4 10 核，32 GiB，Temurin 17.0.21.1，堆 1–4 GiB。主世界种子 20261231，首批预热，后四批共 144 个目标区块。下表各轮使用独立 JVM，保留阶段 JFR，关闭逐点核对和阶段快照。M 为 ModernFix 5.29.2，N 为《落幕曲》1.6.8 中单独取出的 Noise Boost 1.2.2。

复测整批净收益时，用[纯计时配对](../bench.md#预览初筛和补测)只改变空气短路。第一条预览保留地表并行与 ModernFix，第二条还保留 Noise Boost。

```sh
M=.local/ecosystem/modernfix.jar
N=.local/servers/closing-song/mods/noise_boost-1.2.2.jar
./dev benchmark suite worldgen pair --plan --mode surface "$M" --vs --mode surface --aquifer air "$M"
./dev benchmark suite worldgen pair --plan \
  --mode surface "$M" "$N" --vs --mode surface --aquifer air "$M" "$N"
```

纯 Forge 对照用 `./dev benchmark suite worldgen pair --plan --vs --aquifer air`。换种子时两侧都传 `--seed 42`，放大世界同时传 `--amplified`。

要核对判断次数，单独运行 `./dev benchmark suite worldgen --aquifer check --mode surface "$M"`。要核对实际短路后的地表与雕刻，选用相同种子、世界类型和方块状态表的 [REF](../scheduler/README.md#单独派发洞穴雕刻)，两侧都采集 `--verify-carvers`。

```sh
./dev benchmark suite worldgen --verify-carvers --reference "$REF" --mode surface --aquifer air "$M"
```

## 怎么定位收益

每轮有 1,024 个 BIOMES 和 784 个 NOISE 事件。BIOMES 包含创建 NoiseChunk 和预取九点的成本，后台填充包含实际判定与写入，NOISE 还包含任务排队和释放等待。各列取三个独立进程的中位数。

| 组合 | 可 Tick (s) | 含外围 FULL (s) | BIOMES P50 (ms) | 后台填充 P50 / P95 (ms) | NOISE P50 / P95 (ms) | 释放排队 P50 / P95 (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Forge | 7.167 | 9.193 | 3.032 | 22.373 / 34.455 | 29.942 / 53.046 | 6.489 / 27.395 |
| Forge + air | 6.364 | 8.241 | 3.161 | 12.273 / 21.741 | 19.684 / 42.648 | 6.108 / 24.559 |
| M + surface | 4.798 | 5.981 | 2.326 | 23.448 / 37.352 | 33.444 / 77.084 | 7.807 / 50.830 |
| M + surface + air | 4.164 | 5.293 | 2.136 | 13.004 / 25.087 | 21.078 / 47.490 | 6.291 / 32.914 |
| M + surface + N | 4.358 | 5.436 | 1.855 | 16.933 / 30.630 | 26.286 / 66.745 | 7.693 / 43.628 |
| M + surface + N + air | 4.025 | 5.045 | 1.882 | 11.606 / 19.815 | 19.855 / 44.906 | 6.503 / 31.813 |

纯 Forge 加入 air 后，后台填充 P50 降低 45.1%，BIOMES P50 增加 0.129 ms。按 JFR 中实际执行区间求并集，后台填充覆盖的时间从 3.251 s 缩短至 2.126 s，峰值并发均为 9。M + surface 加入 air 后，覆盖时间从 3.391 s 缩短至 2.197 s。

M + surface + N + air 的三轮中，后台填充峰值并发均为 9，FEATURES 峰值并发均为 1。576 个 FEATURES 事件合计耗时分别为 1.492、1.544、1.615 s。下一步分开测量这个阶段的结构放置、矿脉与植被。

## 各轮时间与原始记录

Forge 与 M + surface 两组分别交替开关 air。Noise Boost 的两组分批执行。表内每行按记录顺序排列。

| 组合 | 目标可 Tick (s) | 含外围 FULL (s) | 目录后缀 |
| --- | --- | --- | --- |
| Forge | 7.167 / 6.926 / 7.270 | 9.193 / 8.942 / 9.341 | qe8a5H、30dUpm、DhF4Ew |
| Forge + air | 6.468 / 6.364 / 6.266 | 8.289 / 8.241 / 7.993 | Ll82ie、SJPJiK、EIepIj |
| M + surface | 4.521 / 5.180 / 4.798 | 5.651 / 6.438 / 5.981 | vmAM89、R03X0Y、ErpGcA |
| M + surface + air | 4.010 / 4.164 / 4.332 | 5.200 / 5.293 / 5.389 | W6y6vB、bK6QXz、cAcst2 |
| M + surface + N | 4.499 / 4.358 / 4.118 | 5.592 / 5.436 / 5.246 | IlWePF、UpMJmp、LiD2I6 |
| M + surface + N + air | 4.077 / 4.025 / 3.907 | 5.045 / 5.047 / 4.988 | WRmQVn、vxPkcI、Bpne3O |

## 怎样核对生成

`check` 在每个准备短路的位置调用原算法，按区块汇总实际返回空气的次数。单独运行 `air` 跳过这些调用，在地表和雕刻完成时分别复制整个目标区块，各比较 14,155,776 个方块位置。

| 世界与组合 | Forge 基准 | 逐点核对 | 核对次数 | 实际短路 | 地表 / 雕刻不同位置 |
| --- | --- | --- | ---: | --- | ---: |
| 默认 20261231，M + surface | nFhgHe | s7H028 | 49,953,783 | QMTnEk | 0 / 0 |
| 默认 42，Forge | GEcSml | ud5cgU | 50,059,788 | CmYbJN | 0 / 0 |
| 默认 20261231，M + surface + N | nFhgHe | WG5N3Q | 49,953,783 | DQWZ7r | 0 / 0 |
| 放大 42，Forge | umpm5h | kD4HeH | 47,252,426 | CbxVmv | 0 / 0 |

共核对 197,219,780 次，全部返回空气。放大世界有 35 个目标区块在地表阶段高于 Y=128，最高到 Y=214。四组实际短路后的群系、结构和方块实体与各自基准一致。装饰后最终方块按表中顺序分别有 18,748、5,229、17,929 和 7,410 处不同。

18 轮计时的群系、结构均一致。合并目标区的方块实体并统一[矿井刷怪笼的两个基线坐标](../scheduler/variation.md)后，内容全部一致。

按[流体重载实验](../scheduler/variation.md#27-格流体)复制 QMTnEk 并加载四个区域。先前关注的 27 处流体中，26 处在初次保存时是空气。重载后两次查询相隔 213 Tick，停服读盘时 27 处均与 1Enpm1-settle 一致。

原始记录位于本机 `.local/reports/worldgen-<后缀>/`，包括 `worldgen.json`、`generation.jfr`、`report.md` 与各区块的 NBT。重载副本后缀为 QMTnEk-settle。
