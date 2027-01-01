# 世界生成调度对照

[调度链与候选方案](../../../docs/research/modules/worldgen/scheduler/README.md) · [实测结果](results.md) · [ModernFix 与地表规则](../surface/README.md)

在仓库根目录执行。首次使用先按[开发指南](../../../docs/development.md)运行 `./dev smoke` 准备独立 Forge 安装。每次命令创建独立世界，复用该安装的依赖和 EULA，绑定本机随机端口。

```sh
./dev benchmark suite worldgen
# 把第一次输出的实验目录填入 REF
REF=.local/reports/worldgen-xxxxxx
./dev benchmark suite worldgen --reference "$REF" --mode surface
./dev benchmark suite worldgen --reference "$REF" --mode layers
./dev benchmark suite worldgen --reference "$REF" --mode direct
./dev benchmark suite worldgen --reference "$REF" --mode both
```

`forge` 保留原调度，`surface` 将地表任务直接交给后台池，`surface2` 与 `surface4` 在同一池中分别限制为两路与四路。`layers` 在地表并行上增加[主世界规则短路](../../../docs/research/modules/worldgen/surface/README.md)，`direct` 在填充完成线程执行释放回调，`both` 叠加 `surface` 与 `direct`。首批预热和后四批测量使用相同的调度模式，预热结束才开启阶段录制。用 `--seed` 指定相同的整数种子，默认为 20261231。

## 单独派发洞穴雕刻

在 `surface` 基础上，`split` 先按原优先级出队再转交独立串行邮箱，`pipeline` 等依赖就绪后直接提交到独立串行邮箱。用 `--verify-carvers` 同时保存地表和雕刻两个边界，计时轮去掉该参数。见[三组对照结果](../carvers/README.md)。

```sh
./dev benchmark suite worldgen --verify-carvers
REF=.local/reports/worldgen-xxxxxx
./dev benchmark suite worldgen --verify-carvers --reference "$REF" --mode split .local/ecosystem/modernfix.jar
./dev benchmark suite worldgen --verify-carvers --reference "$REF" --mode pipeline .local/ecosystem/modernfix.jar
```

## 对照其他模组

位置参数为本机 JAR，连同依赖一起传入。用 `--config` 复制指定配置到实验目录的 config 下。例子使用本机研究目录里的文件名。

```sh
./dev benchmark suite worldgen --reference "$REF" .local/ecosystem/noisium.jar
./dev benchmark suite worldgen --reference "$REF" .local/ecosystem/c2mef.jar
./dev benchmark suite worldgen --reference "$REF" --config .local/c2me.toml .local/ecosystem/c2mef.jar
./dev benchmark suite worldgen --reference "$REF" .local/ecosystem/chunkopt.jar .local/ecosystem/architectury.jar
```

C2MEF 0.2.0+alpha.12 先跑默认配置。复制这轮生成的 config/c2me.toml，将 `[threadedWorldGen]` 中的 `enabled` 设为 `true`，其他项保持原值。核对日志中 `com.ishland.c2me.threading.worldgen.mixin` 是否被禁用。

## 一轮测什么

[采样器](../../../targets/1.20.1/forge/src/gameTest/java/io/github/tatsukimeng/tickstride/gametest/worldgen/scheduler/WorldgenRun.java)在主世界关闭随机 Tick 与自然刷怪。每批同时提交 6×6 个强加载 Ticket，避免 `ServerLevel.setChunkForced` 对每个位置先同步取区块。首批从区块 (10000, 10000) 开始预热，后四批每次沿 X 前进 80 个区块。批次之间保持已加载区域，全部结束后释放 Ticket 并正常停服。

| 指标 | 口径 |
| --- | --- |
| 目标区可 Tick | 首个 Ticket 提交前到 Tick 末首次观察到 36 个位置均可 Tick |
| 含外围 FULL | 从相同起点到中心就绪且外扩两圈的 100 个区块全部可通过 getChunkNow 取得 |
| 填充及释放排队 | 包装 `supplyAsync` 与 `whenCompleteAsync` 的执行器，测量提交到 Runnable 开始 |
| 执行历时 | 探针事件历时减去排队。包含 Runnable 内同步触发的续体 |
| 地表与雕刻排队 | 从依赖就绪后提交到任务开始，含转交后在后台池的等待 |
| 后台填充、地表、雕刻和特征放置并发 | 填充只取扣除排队后的执行区间。按阶段统计，累计为该阶段所有事件历时之和，覆盖为时间区间并集长度，峰值为同时活跃的最大事件数。任务开始前的排队计入整批历时 |
| 重叠时间 | 每次释放等待与指定状态所有区间的并集求交，再按等待者累加。多个等待者可同时等待 |
| 阶段 P50、P95 | 全部测量区域含外围依赖，按事件历时的最近秩计算。预热区按 X 坐标排除 |

两个终点按 Tick 采样，首尾存在 Tick 粒度误差。结果目录中的 `report.md` 列出每批时间和阶段分布，`worldgen.json` 记录原始纳秒值、版本及差异，`generation.jfr` 供[离线复算](../../../tools/WorldgenSummary.java)。

## 区分地表变化与后续装饰

诊断轮结束后，[快照工具](../../../targets/1.20.1/forge/src/gameTest/java/io/github/tatsukimeng/tickstride/gametest/worldgen/scheduler/TerrainSnapshot.java)按坐标保存 144 个压缩 NBT。逐格比较方块状态，并对照群系、结构、方块实体和高度图。使用相同方块注册表的组合。对照中的方块状态变化按种类和数量列在 `worldgen.json`。

单独运行以下两组，在 `buildSurface` 返回时额外复制每个目标区块的方块状态，记录为 `surface`。这项复制进入测量窗口，性能表采用关闭复制的轮次。

```sh
./dev benchmark suite worldgen --verify-surface
# 使用带地表快照的基准目录
./dev benchmark suite worldgen --verify-surface --reference .local/reports/worldgen-xxxxxx --mode surface
```

每轮新建世界，交替运行基线和候选。按坐标列出基线出现过的状态，对照候选各轮。对树木和矿物同时统计区域总量，对跨区结构合并相邻区块的方块实体，核对数量、类型和内容。流体按相同的游戏 Tick 窗口复测。判定示例见[生成差异复核](variation.md)。
