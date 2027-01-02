# 读一组 Bench 结果

先确定 A 和 B 分别启用了什么。比如[定点生成](worldgen/queries-results.md)比较原组合与加装 Tickstride，结果包含三项优化的共同影响。[组件查询](worldgen/queries.md#三项一起开启)在同一份正式 JAR 上切换开关，用特定输入单独计时。

## 找到每轮报告

命令在仓库根目录执行，选择和手头材料对应的一条。下表里的命令只读已有实验。

| 手头材料 | 读取方式 |
| --- | --- |
| `matrix.json` 所在目录 | `./dev benchmark suite worldgen matrix status "$RUN" --paths` 列出任务、完整对、A/B 均值和目录 |
| `queue.json` 所在目录 | `./dev benchmark suite worldgen status "$RUN" --paths` 列出每对、变化范围和运行成本 |
| 单个进程目录 | 先看 `report.md`，再查 `environment.json` 的 JVM 参数与场景、`runtime.json` 的实际堆和处理器数、`console.log` 的完成与保存记录 |
| 本机导出清单 | `./dev benchmark suite worldgen audit "$MANIFEST"` 复核并生成[结果表和证据索引](export.md#先复核再导出) |
| 仓库里的公开数据 | 在 `scenarios/<模块>/results/` 选数据集。查 `rows[].baseline.runs`、`candidate.runs` 和 `recording`，或从官网组合详情下载逐轮 CSV |

`order` 是实际启动顺序。BA 表示先启动 B，表格和清单里的两列仍按 A、B 排列。判断可比性时对照游戏与 Loader、正式 JAR、上游版本与配置、种子和区域、预热、JVM、可用核数、资源配额和电源模式。

## 确定收益

| 指标 | 读数与用途 |
| --- | --- |
| `readyNs` | 每批中心 6×6 到达可 Tick 状态。四批共 144 个中心区块 |
| `batchNs` | 每批等到含外围的 10×10 全部 FULL。四批共 400 个区块，时间包含中心就绪 |
| `warmupNs`、`cost.json` | 首区预热，以及服务端启动、停服和整轮成本。用来安排实验预算 |
| `queries.json` | `operations` 是每批操作数，`ns` 是各批总耗时，`results` 是对应批次的返回值汇总。每次操作的均值为每批平均耗时除以操作数 |
| 空服 `metrics.json` | MSPT 看每 Tick 执行成本，P99 看慢 Tick，`over50` 看超过 50 ms 的次数。更新间隔还包含节拍等待 |

世界生成先合计每个进程的四批，组件先平均每个进程的三批。两侧各自按进程等权平均。耗时变化为 `(B 均值 / A 均值 − 1) × 100%`，负值表示省时。先用原值计算，最后统一舍入。再看每一对的方向、范围、绝对差值和次要指标。

例如[ChunkOpt 组合](worldgen/queries-results.md#各组合的逐轮结果)里，三对中两对更快，第一对慢了 0.539 秒，平均多用约 0.011 秒。报告保留三对和上游版本，解释均值与逐对方向为何不同。

## 解释耗时来源

阶段和组件回答不同问题。先在纯计时里找耗时变化集中的区域，再用同一组合另录的 JFR 定位阶段。对照每个区域的工作量和调用位置，最后看相同输入下的组件成本。

| 诊断字段 | 判断方法 |
| --- | --- |
| `count`、`sumNs` | 区分任务数量与单次成本。累计耗时会把同时执行的任务分别计入 |
| `coveredNs`、`areaCoveredNs` | 合并同一阶段重叠的时间区间。跨阶段也会重叠，各阶段覆盖时间不能直接相加推算 FULL |
| `peak`、P50、P95、最长任务 | 峰值是最多同时在执行的任务数。用各轮的分位数和最长任务定位慢批次，再查排队与执行 |
| `structureQueries` | 高度、整列、不同整列坐标、4×4 水平单元。看同一位置或相邻位置可复用多少工作 |
| `structurePlacements` | 放置调用次数和合并后的覆盖时间。放置已计入装饰，一个起点能覆盖多个区块 |
| `samples` 报告 | 栈顶出现次数定位 CPU 热点，调用栈出现次数查调用来源。占比的分母是筛选后的样本量 |

例如[地下密室与深渊裂谷](worldgen/queries-results.md#结构选址与放置)的主要工作不同。前者频繁查询相邻地形列，重点看单列复用和选址耗时。后者主要在放置结构，优先查放置过程中哪些方法占用 CPU。换种子、模组或路线后，先对照工作量再解释变化。局部计时降幅不能直接当作整批降幅。

## 回到实现

- 开关与预期不符，查 `logs/debug.log` 中实际应用的 Mixin。要证明路径被调用，再查测量期的 `evidence` 或[结构明细与执行栈](worldgen/bench.md#结构明细与-cpu-采样)。`hit`、`miss`、`untracked` 分别表示命中、未命中和未采集。
- 行为有疑点，先看[快照](worldgen/bench.md#离线逐格核对)中最早发生变化的阶段。涉及持久化时按坐标查[存档](worldgen/bench.md#检查保存和重进)。已知装饰波动直接忽略。
- 结论写回组件页。记录哪种输入能命中、成本落在哪里、上游组合与行为结果，说明保留或停止的依据。是否补测按[停止条件](README.md#何时继续或停止)判断，公开数据走[官网同步](export.md)。
