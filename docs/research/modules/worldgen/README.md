# 世界生成怎样交付一个区块

以 Minecraft 1.20.1、Forge 47.4.32 独立服、主世界默认噪声生成器为例。问题是玩家进入未探索区域后，哪个环节决定了区块交付速度。下文以[本地映射源码](../../../development.md)的类与方法定位。换生成器、版本或 Loader 时重新确认执行者和读写范围。

[调度器](scheduler/README.md) · [结构选址](noise/structures.md) · [群系采样](biomes/README.md) · [方块读写](blocks/README.md) · [噪声填充](noise/README.md) · [含水层](aquifer/README.md) · [地表规则](surface/README.md) · [洞穴雕刻](carvers/README.md) · [特征放置](features/README.md) · [分阶段 Bench](../../../../scenarios/worldgen/README.md) · [组件与模组兼容性](compatibility.md) · [模块索引](../README.md)

## 从移动到一个生成请求

1. **玩家改变位置。** `ChunkMap.move` 更新玩家位置、距离管理器中的玩家来源及追踪范围。已有可发送区块可从 `updateChunkTracking` 直接进入发送。新进入视距的坐标不一定要生成。
2. **距离决定所需状态。** `DistanceManager.runAllUpdates` 推进 Ticket 距离和持有者更新，`ChunkHolder.updateFutures` 根据等级变化安排可访问、可 Tick 等不同状态。同步调用者也可经 [ServerChunkCache](../chunk.md) 请求某个状态。按调用方记录请求来源。
3. **复用、读盘或生成。** `ChunkHolder.getOrScheduleFuture` 可复用已有 Future。`ChunkMap.schedule` 对 EMPTY 调用 `scheduleChunkLoad`，读取已有数据或建立空 ProtoChunk。存档可能只完成部分阶段。满足状态且无需加载依赖时可直接走 `load`。LIGHT 还会安排光照 Ticket 和加载依赖。
4. **收集依赖。** `scheduleChunkGeneration` 调用 `getChunkRangeFuture`，待邻区条件满足后按优先级把续体派给 worldgen 邮箱。再次检查中心区块状态，已满足则走 `load`，否则走 `generate`。分别统计调度、进度回调和实际生成次数。
5. **提交结果。** `ChunkStatus.generate` 调用阶段任务，在返回的 Future 正常完成后处理结果。成功时推进尚未达到该状态的 ProtoChunk。依赖无法满足、Ticket 降级、卸载和异常要分开记录。一个已失去需求的结果不能写回重新加载的实例。

## 依赖半径与写入范围

`ChunkMap.getDependencyStatus` 对中心要求上一个状态。邻区按横纵偏移绝对值的较大者计算环距，再用目标状态对应的距离加环距查询 `ChunkStatus.getStatusAroundFullChunk`。半径 8 的候选方阵含中心共 289 个位置。许多位置已有结果，邻区要求也可能更低。

以 FEATURES 为例，中心要求 CARVERS，第 1 圈要求 CARVERS，第 2 圈要求 BIOMES，第 3 至 8 圈要求 STRUCTURE_STARTS。相邻中心可共享依赖。计算吞吐时按实际完成数去重，解释延迟时追最后满足的依赖。

表中“依赖”取自 `ChunkStatus` 注册范围。“写入”只描述本阶段构造的 `WorldGenRegion` 对 `setBlock` 的限制，见 `ensureCanWrite`。禁止表示该接口不允许写方块，中心表示只能写中心区块，邻圈表示允许相邻一圈。直接改区块数据、共享随机源和第三方回调仍须另查。

| 状态 | 依赖 | 执行路径与产物 | 计时要分清的工作 |
| --- | ---: | --- | --- |
| EMPTY | 独立读取 | `scheduleChunkLoad` 读取、升级和解码 NBT，或创建空区块 | 区分存档命中、缺失与读取异常。此入口不经过生成事件 |
| STRUCTURE_STARTS | 0 | 允许生成结构时调用 `createStructures`，随后通知结构起点可用 | 候选结构集、选址、部件布局与通知。加载已有起点也会通知 |
| STRUCTURE_REFERENCES | 8 | `createReferences` 收集邻区与本区相交的结构引用，写入禁止 | 分开统计检查的起点数量和实际引用数 |
| BIOMES | 8 | `createBiomes` 在后台执行 `doCreateBiomes`，结合气候采样和新旧地形混合填充群系，写入禁止 | 后台排队、气候采样、群系选择 |
| NOISE | 8 | `fillFromNoise` 取得区块节访问权，后台 `doFill` 计算密度、含水层、写方块与高度图，再异步释放区块节。写入限中心 | 分离实际填充、释放回调与旧世界基岩处理。详见下文 |
| SURFACE | 8 | `buildSurface` 按地表规则处理方块，写入限中心 | 规则求值与实际改写数量 |
| CARVERS | 8 | 准备旧区块雕刻掩码，再调用 `applyCarvers` 处理洞穴等，写入限中心 | 候选雕刻器、掩码过滤与方块修改 |
| FEATURES | 8 | 初始化高度图，调用 `applyBiomeDecoration`，生成边界更新，写入可到邻圈 | 按装饰步骤分开结构放置、矿物和植被等特征 |
| INITIALIZE_LIGHT | 0 | 初始化光源、关联光照引擎，调用 `initializeLight` | 光源准备与光照队列等待，加载路径也有相应工作 |
| LIGHT | 1 | `lightChunk` 按光照有效性安排传播 | 比较传播 CPU 和完成通知，参见[光照](../lighting.md) |
| SPAWN | 0 | 非升级区块调用 `spawnOriginalMobs`，写入禁止 | 首次填充生物与日常刷怪分开，保留随机序列 |
| FULL | 0 | `protoChunkToFullChunk` 经主线程邮箱复核 Ticket，转换或解包 LevelChunk 并接入世界 | 主线程排队、转换和注册 |

## 哪些工作可以重叠

`ChunkMap` 为本维度建立 worldgen、主线程和光照处理入口。`ProcessorMailbox` 通过调度标记限制同一邮箱的消费。同步阶段在回调返回前占用该次消费。异步阶段可以先返回 Future，之后在其他线程工作。按实际执行区间的重叠程度测并行度。

- **噪声填充。** `NoiseBasedChunkGenerator` 把填充提交到 `Util.backgroundExecutor()`，释放区块节的 `whenCompleteAsync` 使用传入执行器。即使数学计算已经结束，阶段也可能等在释放回调。比较后台执行片段和回调排队后，再决定查[数学计算](../math.md)还是[调度](../scheduling.md)。
- **结构与装饰。** `ChunkGenerator.applyBiomeDecoration` 中的 `placeInChunk` 和 `placeWithBiomeCheck` 分别处理结构与特征。两个中心相隔两个区块时仍可能写到同一邻区。即便写入不相交，也要核对读写依赖、生成器共享状态、随机消耗和 Forge 回调。
- **线程供给。** 核对 JVM 可见处理器数和 `max.bg.threads`。该版本 `Util.makeExecutor` 将可见处理器数减一后限制在 1 到上限之间。JVM 可见 1 核或 2 核时，目标并行度均为 1。队列就绪、任务运行和 CPU 利用率应分别测量。

## FULL 以后还要等什么

`prepareAccessibleChunk` 和 `prepareTickingChunk` 的邻区要求不同。后者等待中心及周围一圈达到 FULL，经主线程后处理并调用 `startTickingChunk`，再为追踪玩家执行 `playerLoadedChunk`。已加载区块也可能从玩家追踪更新进入同一发送路径。由[网络模块](../network.md)区分构包、实体追踪、发送与客户端呈现。

[保存路径](../storage.md)另行追踪。区块释放前需等待范围依赖完成。停止请求后检查工作排空、正常保存、卸载和重进。
