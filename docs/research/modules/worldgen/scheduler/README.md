# 世界生成调度器

Minecraft 1.20.1 Forge 47.4.32，主世界默认生成器。[父流程](../README.md)给出各状态的读写范围。本组件从依赖就绪追到生成 Future 发布结果。

[三轮对照结果](../../../../../scenarios/worldgen/scheduler/results.md)支持继续研究地表并行。单独缩短释放排队没有带来整体提速。[生成差异复核](../../../../../scenarios/worldgen/scheduler/variation.md)记录了同种子波动、跨区矿井和流体更新对快照的影响。

## 为什么先测回调

[首次录制](../../../../../scenarios/worldgen/probe.md)以最早的生成事件为零点。外围区块 (9987, 9994) 的 STRUCTURE_STARTS 在 916.92 至 1036.32 ms 执行。线程采样命中 JigsawPlacement、模板读取和形状相交。六个 NOISE 在 916.27 至 916.61 ms 开始，集中在 1036.37 至 1036.55 ms 结束。要区分填充慢与回调晚，直接测量完成回调提交到运行的间隔。

## 从入队到发布

1. 依赖满足后，`ChunkMap.scheduleChunkGeneration` 通过传入的执行器给 worldgen 提交任务。消息携带位置和 `ChunkHolder.getQueueLevel`，提交时读取优先级。
2. `ChunkTaskPriorityQueueSorter` 的控制邮箱按等级变化、释放、提交、取任务的顺序处理消息。等待队列按优先级和区块组织。`pollTask` 弹出一批，逐条通过 `ask` 发送，等待这一批的确认后才取下一批。
3. `ProcessorMailbox` 串行运行同一邮箱里的 Runnable。`message` 包装器在 Runnable 返回时发确认。同步生成结构会占住邮箱，返回异步 Future 的任务可先让出邮箱。主线程、光照和世界生成各有自己的处理入口。
4. `NoiseBasedChunkGenerator.fillFromNoise` 先取得各区块节，再用后台池执行 `doFill`。完成时 `whenCompleteAsync` 把释放操作交还传入的执行器，再过一次排序与邮箱。失败也要释放相同的区块节。
5. 完成回调会触发后续非异步续体，包括旧地形处理和 ProtoChunk 状态推进。改变执行器也会改变这些续体的运行线程。后续阶段仍须通过邻区依赖，主线程在 FULL 转换时检查 Ticket。区块卸载、失败和停服沿用游戏 Future 与保存依赖。

## 实验选择

把后台填充排队、执行和释放回调排队分别计时。若耗时集中在写方块，先测 Noisium。若回调排队占长尾，比较原邮箱与缩短回调路径。若回调变快而交付不变，追踪阻塞后续阶段的同步工作。对同坐标区块逐项比较生成内容，候选仅在独立实验世界运行。

[实验约定](../../../../specs/worldgen/0001-scheduler.md) · [第三方实现](upstream.md) · [运行对照](../../../../../scenarios/worldgen/scheduler/README.md)

## 候选设计

首轮固定种子 20261231 的四批数据里，784 次释放回调的排队区间合计 5817 ms。其中约 4580 ms 与 SURFACE 执行区间相交。按每个等待者累计，同一段地表计算可影响多个等待者。优先拆开这两处改动。

| 模式 | 调度调整 | 行为风险 |
| --- | --- | --- |
| direct | 填充完成的线程直接运行原释放回调，保留 Future 的成功和异常链 | 后续同步续体也可能转到完成线程，改变状态发布顺序 |
| surface | 保留依赖检查和原邮箱的出队次序，出队后将 SURFACE 任务交给游戏后台池 | 多个中心的地表规则会并发执行，完成顺序可能影响邻区后续装饰 |
| both | 同时启用上两项 | 用单项组区分排队改善和实际吞吐改善 |

`SurfaceSystem.buildSurface` 每次创建自己的列游标和规则上下文，通过中心区块的 BlockColumn 修改方块和流体后处理列表。群系查询会读邻区，依赖范围保证对方已具备群系数据。自定义规则共享的可变状态需要另查。候选不改变 FEATURES、结构放置、随机数或优先级算法。
