# Forge 1.20.1 调度实现对照

## C2MEF

[0.2.0+alpha.12](https://modrinth.com/mod/c2mef/version/h9trYS7V) 将并行生成拆进内嵌的 threading-worldgen JAR。默认 `threadedWorldGen.enabled` 为 false。本次开启组只改这一项，运行配置记录的全局并行度默认值为 2。

- `ChunkStatusUtils.getThreadingType` 将结构起点与引用、群系、噪声、地表、雕刻和初始生物列为可并行。FEATURES 由 `allowThreadedFeatures` 决定并行或串行。光照初始化与传播保留原路径。
- `runChunkGenWithLock` 构造邻区位置集合，将任务交给 `NeighborLockingTask`，调用者等待其 Future。状态需求降低时可通过 Ticket 等级判断工作是否已失去需求。
- 默认组合仍有独立的生成优化，例如含水层路径。用同版开关对照隔离并行模块的影响。线程数、范围锁和执行器排队都影响历时。

## ChunkOpt

[1.2](https://modrinth.com/mod/chunkopt/version/2tCB48gZ) 配合 Architectury 9.2.14。`ChunkStatusGenerateMixin.chunkopt$parallelGenerate` 排除 NOISE 和 FULL，再检查 `ParallelStatuses.safe` 的群系、地表、雕刻、特征、结构起点与引用。通过游戏后台执行器提交工作。

FEATURES 按中心及相邻一圈的位置映射到一组信号量，任务完成或异常时释放。JFR 阶段从提交前开始，包含任务排队。启动日志记录预热 1010 个结构模板。本次测强加载 Ticket，玩家方向预测和独立区域预生成命令不在负载中。

## Noisium

[2.3.0](https://modrinth.com/mod/noisium/version/gbYUKrDP) 在 NOISE 内拦截区块节写入，直接更新调色板存储与计数。[写入实现](../../../ecosystem/server.md#世界生成与存储)保留了外层排队路径。把它作为算法对照，观察缩短填充工作能否缩短交付时间。

## Tickstride 的取舍

优先让单区块写入的 SURFACE 离开串行邮箱。保留原先的邻区条件、出队优先级和 Future 依赖。FEATURES 保持原路径。若上游已改写调度器，先确认是否仍走同一执行器，避免二次分发。实验流程见[调度实验](../../../../../scenarios/worldgen/scheduler/README.md)。
