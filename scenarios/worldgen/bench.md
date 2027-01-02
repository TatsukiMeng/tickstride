# 世界生成实验怎么选

[测量约定](../../docs/specs/profiling/0004-worldgen-bench.md) · [固定区域](scheduler/README.md) · [配对实测与成本](bench-results.md) · [模块流程](../../docs/research/modules/worldgen/README.md)

先按[通用停止条件](../README.md#何时继续或停止)定主指标和最小改善。涉及第三方时按[组件归属](../../docs/research/modules/README.md#怎样测出一个组件的价值)选择两组。首次需要开服时按[独立 Forge 安装](../../docs/development.md#正式-jar-冒烟测试)准备环境。Mac 使用电池时可查状态、预览、离线核对和停服。

## 接手已有实验

从[组件记录](README.md)找到 `.local/reports/` 下的目录，核对版本和开关。

| 已有输入 | 可以直接做什么 |
| --- | --- |
| `worldgen-matrix-*/matrix.json` | [多组合队列](matrix.md)的 `matrix status` 查完整对、均值与余量，`matrix export` 找导出清单 |
| `worldgen-pair-*/queue.json` | 用 [status](#看完首对再决定) 查看两侧实际开关、完整对、收益方向与成本。RUN 是队列目录 |
| `worldgen-*/generation.jfr` | 查看同目录的阶段报告。带 `--detail` 的录制可[按类型拆分装饰](features/README.md#离线分析顶层放置) |
| 结构探针或 JVM 采样的录制 | [按结构和调用栈分析](#结构明细与-cpu-采样)，兼容旧版选址和部件记录 |
| 单轮报告的 `world/region/` | [检查保存和重进](#检查保存和重进)，读取区块、结构引用、方块实体与战利品 |
| 两份以上诊断目录中的目标区块 NBT | [离线对照](#离线逐格核对)相同坐标的方块、群系和结构，追加已有重复基准排查随机波动 |
| `cells.bin` | [离线回放](#地形插值的局部迭代)插值器输入，核对通过后再测单元计算 |

缺少证据时，再按问题选择[诊断或计时](#单轮计时与诊断)。

## 大型结构与密集读写

只调一段公共计算时先用 [queries](queries.md#只测一个组件)。

`--sites` 切换到[四个定点区域](queries.md)。普通四批仍用默认坐标。配对两侧都加 `--sites`，诊断和离线核对沿用同一组区域。正式 JAR 放在对应组的参数里。`--disable` 关闭指定正式组件，其他组件保留默认值。测试 JAR 的 `--columns`、`--heights` 只用于旧实验。

```sh
jar=targets/1.20.1/forge/build/pack/tickstride.jar
./dev gradle packArtifact
./dev benchmark suite worldgen pair --plan --sites --disable columns,biomes,blocks "$jar" --vs --sites "$jar"
```

## 地形插值的局部迭代

改计算方法先查最近一次成功采集的输入。已有输入时，停服状态也能逐位核对。

```sh
./dev benchmark cells status
./dev benchmark cells replay
```

缺少输入或需要在游戏内验证时，接电后启动独立 Forge 组件服。capture 采集同一种子下四个坐标的插值器角点和原版输出，写入本次实例的 cells.bin。已运行的组件服可直接使用。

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
./dev benchmark cells list
./dev benchmark cells micro
```

replay 和 micro 可追加指定的 cells.bin 路径，默认使用本目标最近一次成功采集的文件。重启组件服后仍可离线使用这份输入。游戏内 compare 使用本次进程采集的数据。replay 检查每个单元的 128 个 double，差异按从零开始的样本号和位置报告。list 只列出 JMH 方法。micro 单独启动 JMH，标量和批量各一个独立 JVM，每个进程先在计时外读文件并核对，预热三次、测量五次，每次 300 ms，单位为微秒每整组。环境和 jmh.json 放在 `.local/reports/micro-cells-*/`。

涉及游戏调用时用 compare，确定有价值后再测整批。输入格式见[插值回放约定](../../docs/specs/worldgen/0007-cell-replay.md)。

## 单轮计时与诊断

**单轮默认做诊断。纯计时显式加 `--timing`，两组对照用 `pair`。** 去掉 `--detail` 只会关闭细分事件，阶段 JFR 与最终快照仍会生成。纯计时与 `--reference`、`--verify-*`、`--detail`、`--trace-queries`、`--structures`、`--samples`、`--audit`、`--reach`、`--aquifer check` 互斥。

| 要查什么 | 选择 | 每轮保留 |
| --- | --- | --- |
| 四批目标可 Tick 与外围 FULL 各要多久 | `--timing` | worldgen.json、environment.json、cost.json、report.md 和正常保存的世界 |
| 哪个阶段在等待或执行 | 省略 `--timing` | 额外保留 generation.jfr 和 144 个区块快照 |
| 装饰、矿脉、插值内部成本 | `--detail` | 在诊断轮加细分事件，之后用 [placements](features/README.md#离线分析顶层放置) 查询单个装饰类型 |
| 高度和整列请求 | `--trace-queries` | 每次调用的方块坐标、类型、时长和初步地表计算次数 |
| 结构选址失败或拼图构建成本 | `--structures` | 自动启用 `--trace-queries` 与 `--detail`，另记尝试、起点、部件数与内部步骤 |
| 游戏事件里最常执行的方法 | `--samples` | 每 1 ms 请求一次 JVM 执行采样，记录 GC 暂停。按单座建筑归因时配合 `--structures` |
| 改动首次影响哪个阶段 | `--verify-surface`、`--verify-carvers`、`--verify-noise` | 依次覆盖地表、地表与雕刻、噪声填充到雕刻的三个边界 |
| 随机输入或数值是否等价 | 对应算法加 `--audit` | 重放次数与命中结果，含水层单独用 `--aquifer check` |

例如只取单次整批时间，可运行 `./dev benchmark suite worldgen --timing --mode surface --sky`。若要比较原始地形，先用 `./dev benchmark suite worldgen --verify-noise` 取得基准目录 REF。已有同条件基准时直接使用。

```sh
./dev benchmark suite worldgen --verify-noise --reference "$REF" --mode surface --sky
```

预热和测量使用同一候选。worldgen.json 的 warmupNs 单列首批时间，readyNs 和 batchNs 分别记录后四批。地表派发用 warmupSurface、measuredSurface 核对。cost.json 用毫秒记录启动到就绪、停止和单轮总时间，总时间含实例准备与报告生成。

对照 environment.json 的启动配置与 worldgen.json 的 evidence。报告只把四批中实际经过的分支标为命中。比如打开 cells 但密度函数不匹配，计时轮会保留原始结果并停止队列。标签、梯度和空气短路在纯计时中显示未采集，分别用 `--tags --audit`、`--gradient --audit` 和 `--aquifer check` 核对。标签、梯度、矿脉和放置的逐次核对量包含出生区与预热。各路径的[命中条件](../../docs/specs/profiling/0004-worldgen-bench.md#怎么确认候选实际执行)按组件列出。

## 结构明细与 CPU 采样

`RUN` 是含 `generation.jfr` 的单轮诊断目录。下面的命令只读已有录制。

```sh
./dev benchmark suite worldgen structures "$RUN"
./dev benchmark suite worldgen structures "$RUN" --area 2
./dev benchmark suite worldgen structures "$RUN" --id mowziesmobs:wrought_chamber
./dev benchmark suite worldgen samples "$RUN"
./dev benchmark suite worldgen samples "$RUN" --kind structure --id alexscaves:ocean_trench --frame StructureStart.placeInChunk
```

- **选址查询**按方块 X、Z 所在区块归入最近的测区起点。先看请求量，再看不同整列坐标和 4×4 水平单元数。坐标越集中，同一单元的准备工作越有复用机会。高度和整列包含测量期内生成器收到的所有此类请求。按结构名筛选时，查看方法表内该结构触发的调用。
- **结构成本**按注册名列出尝试数、成功数和失败耗时。放置按区块计次，同一个起点能触发多次放置。按 `--namespace` 选择模组，`--area` 从 1 开始，`--chunk X,Z` 用区块坐标。方法表分为候选筛选 `scan`、选址 `attempt` 和放置 `placement`。按自身耗时找热点，按含子调用耗时看整段工作。旧 `columns.tsv`、`structure-components.tsv` 随目录读取。
- **CPU 热点**按采样线程匹配同一录制中的事件，从开始时刻算到结束时刻之前。嵌套时选最内层。用 `--kind` 或 `--id` 指定外层时，统计它覆盖的子调用。常用类型有 `stage`、`attempt`、`structure`、`feature`、`query`、`fill`。栈顶行指采样时执行的方法，调用栈表对每份样本内的同名方法只计一次。用 `--frame` 按方法名片段再筛选。若只显示 `m_...`，执行 `./dev gradle mixinMappings` 后重新读取。
- 两条命令分别在 `.local/reports/worldgen-structures-*/` 和 `worldgen-samples-*/` 写 `report.md` 和 `summary.json`。明细保留全部调用位置或方法计数，终端只显示最慢十次调用或前二十个热点。追踪采集见[结构诊断约定](../../docs/specs/profiling/0007-structure-tracing.md)。

## 离线逐格核对

用 [diff](../../docs/specs/worldgen/0008-snapshot-diff.md) 比较同一种子、世界类型、区域和方块状态表的诊断快照。默认要求模组版本一致。候选只加装 Tickstride 时传 `--added tickstride`，其余模组和重复基准仍须相同。只对已确认不改方块状态表的模组使用这个选项。纯计时目录没有 NBT。Forge 1.20.1 使用原版主世界高度范围 Y = −64 至 319。命令通过 Gradle 在本机读取 NBT，无需开服。

```sh
./dev benchmark suite worldgen diff "$CANDIDATE" "$BASE"
./dev benchmark suite worldgen diff --added tickstride "$CANDIDATE" "$BASE"
./dev benchmark suite worldgen diff "$CANDIDATE" "$BASE" "$REPEAT1" "$REPEAT2"
```

第一个目录是候选，第二个是主基准。先看双方共同采集的阶段中，差异最早出现在哪里。再看最终方块。追加的目录是同一基准多次独立生成的结果。只有同一坐标出现过与候选相同的完整状态，才算复现。

`.local/reports/worldgen-diff-*/` 内，inputs.json 记录输入目录，summary.json 和 report.md 记录各字段覆盖范围与差异数。remaining.tsv 保留待查位置的世界坐标、主基准和候选的状态 ID。variable 为 true 表示基线自身在该位置出现过其他状态。复核案例见[流体更新](scheduler/variation.md)和[整合包容器](features/README.md#落幕曲整合包核对)。

## 检查保存和重进

`RUN` 取单个进程的报告目录，内含 `worldgen.json` 和 `world/`。纯计时也能查。第一条只读保存的区块，第二条比较已有副本。用 `--at` 指定方块坐标，可重复。用 `--structure` 按注册名查看起点与引用。

```sh
./dev benchmark suite worldgen save "$RUN"
./dev benchmark suite worldgen save "$RUN" "$COPY" --at 163720,-25,159944 --structure minecraft:mineshaft
./dev benchmark suite worldgen reopen "$RUN" --plan
```

保存报告在 `.local/reports/worldgen-save-*/`。`summary.json` 中的 `starts` 是有效起点和部件数，`references` 指向起点区块，`entities` 用方块坐标索引类型、战利品表和种子。指定注册名后，对应起点附原始 NBT。默认每区在起点偏移 (2, 2) 的区块内取 X、Z 各 8，检查 Y = −25、7、39 的方块及属性。

`changes.json` 列出高度图、结构字段、方块、方块实体和战利品差异。结构引用按值比较。`pieceMaxY` 单列仅包围盒最高 Y 改变的拼图部件。1.20.1 的 `PoolElementStructurePiece` 在读档时按模板重建包围盒。

需要实际重进时，先选已加载正式 JAR 且关闭实验优化的报告。去掉 `--plan` 会在本机启动一次独立副本，沿用来源的模组和配置，排除测试探针。命令核对版本、加载四处抽查区块、逐处执行方块检查，停服后比较两份存档。副本目录的 `reopen.json` 指向对照报告，启动或保存失败时查同目录的 `console.log`。只为补文档或分析旧结果时，直接用 `save`。

## 整合包专项验证

```sh
./dev benchmark suite worldgen --pack closing-song --verify-noise
```

显式选择 [本机测试副本](../../docs/specs/testing/0001-modpack-instance.md)。从 run.sh 取得 Forge 参数文件，复用已安装的依赖和 EULA。新实验只复制 mods、config、defaultconfigs、kubejs、tacz、tlm_custom_pack、local 中存在的目录，使用独立世界及端口，堆 1–9 GiB，困难难度，允许飞行。涉及额外资源目录的包先核对来源。[远距装饰访问](../../docs/research/modules/worldgen/features/scheduling.md#整合包反例)可能让邻区的写入改变结果，包内保留原装饰调度。

## 预览、初筛和补测

### 只改变一个条件

用 `pair --plan` 展开依赖并查看启动次数。下面只测高空截断。预览中两侧都有 surface、air、edges、cells、bands，只有右侧多出 sky。默认测三对，按 AB、BA、AB 启动六个独立 JVM。

```sh
./dev benchmark suite worldgen pair --plan \
  --mode surface --aquifer air --edges --bands --vs --mode surface --sky --bands
```

- `--vs` 左右分别为报告的 A、B。两侧都写上共用的开关、模组 JAR 和配置。种子、世界类型和整合包必须相同。依赖展开后两侧等效时，命令会在构建前退出。
- `--plan`、`--pairs N` 和 `--reuse` 放在左侧。默认每轮从空世界开始。两侧模组和配置相同且准备多轮对照时，可用 `--reuse` 额外启动一次，保存只含出生区的快照，每轮从副本开始。
- 验证两份正式产物时可预览 `./dev benchmark suite worldgen pair --plan "$BASE_JAR" --vs "$CANDIDATE_JAR"`。两侧都会装测试探针，正式 JAR 由各自的路径指定。查看单轮报告的加载版本，另查正式路径的执行证据。

### 看完首对再决定

确认开关后，去掉 `--plan` 测三对。初筛只测一对时，将 `--plan` 换为 `--pairs 1`。RUN 取输出中的 `.local/reports/worldgen-pair-*/` 目录。要复查已完成的队列，直接运行以下命令。

```sh
./dev benchmark suite worldgen status "$RUN" --paths
```

看主指标的用时变化和另一个终点的代价。负值表示更快。报告用两组各自的平均值计算变化，另列逐对范围。用时增加或改善不足时，按[停止条件](../README.md#何时继续或停止)处理。例如[高空截断初筛](bench-results.md#哪些单项只测一对)只差 3 ms，保留这一对即可。

### 补测与中断恢复

首对通过初筛后，先预览补足三对需要的时间和次数。`--pairs` 指目标总对数。完成一对 AB 后，再补 BA、AB 共四个进程。已完成三对时，预览显示零次启动。

```sh
./dev benchmark suite worldgen resume "$RUN" --pairs 3 --plan
```

确定要补测再去掉 `--plan`。恢复预览和状态查询只读 queue.json。新队列构建一次测试 JAR，并冻结两侧模组与配置。**resume 继续使用冻结输入**。要测新代码、新模组或新配置时重新执行 pair。

- 预计剩余时间取同队列完整对的平均成本。累计用时包含构建、冻结、出生区和失败重跑，扣除暂停时间。出生区准备成本见 spawn 目录的 cost.json。
- 同一工作区的世界生成实验串行执行。Mac 切到电池时先让本轮保存退出，下一次启动前停止。Ctrl+C、区块任务报错或未确认保存也会停止队列。用 status 查原因。输入不变时用 `./dev benchmark suite worldgen resume "$RUN"` 恢复，重做被打断的一对。原始目录按轮保留，report.md 只统计完整对。
