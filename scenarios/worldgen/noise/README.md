# 拆分噪声填充和核对写入

[填充流程](../../../docs/research/modules/worldgen/noise/README.md) · [九点水位上界](../aquifer/README.md) · [固定区域](../scheduler/README.md)

只改插值计算时，先用[真实输入回放](../bench.md#地形插值的局部迭代)。查填充成本用带 `--detail` 的诊断轮，查地形差异用 `--verify-noise`。已有两份快照时直接[离线对照](../bench.md#离线逐格核对)。

REF 指向同种子、同世界类型、同方块状态表且带噪声快照的基准目录。缺少时运行 `./dev benchmark suite worldgen --verify-noise` 取得。下面只核对空气短路。

```sh
./dev benchmark suite worldgen --verify-noise --reference "$REF" --aquifer air
```

`--detail` 在完整区块初始化插值到停止插值之间记录一次 `tickstride.Fill`。每个样本中累加所有 fillSlice 调用和 selectCellYZ 调用，余下时间包括逐点插值、材料判断和写入。原版主世界每区块 768 个单元，四批含外围 784 个区块共 602,112 次。上游接管循环后按实际命中数判读。

核对轮在地表生成入口复制 144 个目标区块。压缩 NBT 中 `noise` 是按区块节、Y、Z、X 排列的方块状态 ID，`noiseHeights` 是两张生成高度图，`noisePost` 按区块节保存流体后处理偏移及顺序。同轮包含地表和雕刻快照。单轮纯计时用 `--timing`，比较两组用 [pair](../bench.md#预览初筛和补测)。

`--lazy` 按需执行逐点插值，`--edges` 复用相邻区块的边界列。叠加 `--audit` 时，分别核对读取的双精度值和命中列的全部样本。若命中数为零，查看上游是否绕过原版更新。

`--cells` 批量填充匹配的最终密度。加 `--audit` 逐位核对，统计执行细洞计算和带结构修正的单元。以 784 个 4×8×4 主世界区块为例，完整覆盖对应 77,070,336 个密度值。

`--gradient --audit` 核对这个进程创建的全部梯度表与采样，包含出生区和预热。表数乘以 6 KiB 是新增 double 数组的有效载荷总量。实际驻留量取决于对应噪声对象的生命周期。

`--sky` 同时启用边界列、最终密度批处理和含水层空气判定。与同样开启这三项的组合对照。原版和 Noise Boost 各从自己的填充入口读取截断层数。用 `--audit` 核对原始计算。另一次诊断启用实际截断，加 `--detail` 统计选取的单元数。原版每减少一个单元应少访问 128 个方块。

```sh
./dev benchmark suite worldgen --sky --audit --verify-noise --reference "$REF"
./dev benchmark suite worldgen --sky --detail --verify-noise --reference "$REF"
```

只测截断时，两侧保留其余三项。用预览确认右侧只多出 sky。

```sh
./dev benchmark suite worldgen pair --plan --edges --cells --aquifer air --vs --sky
```

`--bands` 启用最终密度计算和结构高度筛选。对照加上 `--sky` 后能够缩短切片的区块数。单列实验用 `--columns`，一起启用边界列与密度批处理。`--heights` 单独缓存选址高度。核对轮保留原计算，真实命中省下的列数从去掉 `--audit` 后的独立轮次判断。

```sh
./dev benchmark suite worldgen --sky --bands --columns --heights --audit --verify-noise --reference "$REF"
./dev benchmark suite worldgen --sky --bands --columns --heights --verify-noise --reference "$REF"
```

## 插值回放与热替换

2027-01-02 UTC，Apple M4、Temurin 17.0.21.1、Forge 1.20.1-47.4.32，默认主世界种子 20261231。按[组件服流程](../bench.md#地形插值的局部迭代)采集四列，每列 48 层、每层 8 个插值器。一组共 1,536 个八角输入、196,608 个输出。两次独立启动采到的 cells.bin 字节相同，离线回放逐位一致。

只预热三次时，热替换后的批量实现连续三组用时为 443、453、228 μs。改为两边交替预热至少 200 ms。下表给出每整组的耗时，游戏内取四对中位数，JMH 1.37 报告五个测量窗口的平均值。

| 环境 | 原版或标量 μs | 批量 μs | 加速比 |
| --- | ---: | ---: | ---: |
| Forge 首次 compare | 276.48 | 61.24 | 4.51× |
| 同一进程热替换恢复后 | 274.50 | 60.22 | 4.56× |
| JMH 独立进程 | 267.13 | 58.02 | 4.60× |

恢复前故意改写第 48 号输出。compare 以非零状态退出，定位到样本 0、位置 48。用 reload 恢复源码后核对通过。原始记录在 `.local/reports/` 下的 `cells-LpQFDj/console.log`、`cells-jE10uO/console.log` 和 `micro-cells-BSeifx/jmh.json`。整批增量用同一套开关单独加减 `--cells` 测量。

## 边界列与插值对照 · 2027-01-01

Apple M4、Java 17.0.21.1、Forge 1.20.1-47.4.32、堆 1–4 GiB、种子 20261231。基础组合为 ModernFix 5.29.2、`--mode surface --aquifer air`。每轮预热后生成四批 6×6 目标区块，含外围共 784 次填充。表中取三次独立进程的中位数。原始记录位于 `.local/reports/worldgen-<后缀>/`，批次见 worldgen.json，阶段见 report.md。

| 基础组合上的改动 | 目标可 Tick 合计 s | 含外围 FULL 合计 s | 填充 P50 ms | 目录后缀 |
| --- | ---: | ---: | ---: | --- |
| 无 | 4.210 | 5.342 | 13.461 | O4RgqA cw6JQ5 fDXV9e |
| edges | 3.949 | 4.939 | 11.227 | gLiN8g MYFOu6 tzYf6b |
| lazy | 4.702 | 5.932 | 12.986 | BDtoaX lGZte1 dlT7Fn |
| lazy、edges | 4.058 | 5.185 | 10.701 | PE3aUd zUdNbh 9gII3h |
| Noise Boost 1.2.2 | 3.765 | 4.743 | 11.237 | YVLov3 A1giBt vmQADt |
| Noise Boost 1.2.2、edges | 3.891 | 4.950 | 9.986 | PmO02g qw3tH7 bNJEXA |

单独复用边界列让基础组合的 FULL 用时减少 7.5%。加入 Noise Boost 后，填充 P50 降低 11.1%，FULL 用时却增加 4.4%。优先给原版填充路径复用边界列，按需插值保留为实验项。

## 高空与结构选址核对

每轮对照 77,070,336 个最终密度值。下表三轮的密度逐位一致，144 个目标区块的原始地形、两张生成高度图、流体后处理顺序、地表、雕刻、群系和结构均一致。高空列出核对模式判定可以省去的方块数。

| 组合 | 高空方块 | 需要结构修正的单元 | 单列查询 | 高度命中 / 查询 | 基准与核对后缀 |
| --- | ---: | ---: | ---: | ---: | --- |
| 纯 Forge | 37,056,512 | 384 | 278 | 17 / 246 | youCDA、ZL9h78 |
| 基础组合加 Noise Boost，放大世界种子 42 | 20,596,736 | 0 | 236 | 12 / 168 | Z8MiIP、ldsD46 |
| [落幕曲 1.6.8](../features/README.md#落幕曲整合包核对) | 37,056,512 | 10,688 | 2,467 | 533 / 1,877 | WgXtJA、TE5Q25 |

《落幕曲》里按结构高度跳过 112,192 个单元的修正，占 122,880 个候选单元的 91.3%。同轮对照了 710,952 个选址列密度值和 49,956,247 次含水层空气判定。
