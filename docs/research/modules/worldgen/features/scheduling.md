# 装饰的并行边界

Forge 1.20.1 的[特征放置](README.md)会改变邻区。调度时先区分区块状态依赖、实际读写和共享对象。

## 从派发到照明

1. ChunkMap.scheduleChunkGeneration 先等待中心的上一状态与外围的分级依赖。FEATURES 的中心和邻圈已完成 CARVERS，第二圈可取群系，外圈提供结构起点。返回的 17×17 列表由 WorldGenRegion 使用。原版按优先级在 worldgen 邮箱执行 thenComposeAsync。加载已有状态会走 load。
2. 生成路径在 ChunkStatus.generate 开始 JFR 计时，依次完成高度图初始化、结构和普通特征、跨边界更新，之后将状态写回 ProtoChunk。相邻中心读写同一列时，先执行的任务决定后面的高度、可替换方块和随机消耗。
3. INITIALIZE_LIGHT 只等待中心 FEATURES，先同步初始化光源，再交给光照线程。邻区装饰仍可能写中心。LIGHT 等待周围 INITIALIZE_LIGHT；光照任务通过自己的 Future 完成。修改调度需要同时核对光照和重载结果。

## 读写范围

WorldGenRegion 按请求的最低状态从列表拿区块，ensureCanWrite 允许中心和邻圈写入。结构管理器按引用读取远处的 STRUCTURE_STARTS，群系查询也可能超出写入范围。以 `--reach` 记录装饰期间 getChunk 的距离和请求状态。区分结构起点、群系和可读写地形，遇到超出候选范围的访问就定位调用。

StructureStart 遍历与中心相交的部件。不同起点也可能复用同一模板，StructureTemplate.Palette 用 HashMap 按方块惰性填充缓存。按空间分隔区块无法隔离这一共享对象。试验将带结构引用的装饰额外串行，独立观察共享模板与结构随机状态。

## 上游与本地实验

[C2ME Forge 9.9.6](https://www.curseforge.com/minecraft/mc-mods/concurrent-chunk-management-engine-forge/files/9387498) 同时控制工作线程、锁半径和装饰。其阶段事件包含等待。独立服关闭 allowThreadedFeatures 的 rbxF8I 中，FEATURES 事件同时存在的峰值为 133，实际装饰为 1。开启后的 YdLeUE 中分别为 80 和 5。

将原版事件按进入次序离线排程，相距至多两个区块的中心必须前后执行时，WsumJN 的纯装饰时间与理想关键路径之比为 2.93。相距九格都互斥时只剩 1.08。这个估算用于选实验范围。实测比较原邮箱、独立串行和空间依赖三组，见[调度实验](../../../../specs/worldgen/0006-feature-scheduling.md)。

## 实际依赖

纯 Forge 默认世界 2ddpeG 的 576 次装饰中，中心和邻圈共访问 17,065,936 次。其余 124 次全部请求结构起点，最远六格。空间实验保留原有区块依赖，另外让以下任务按进入邮箱的次序执行。

| 任务对 | 两个中心的最大切比雪夫距离 | 共享内容 |
| --- | ---: | --- |
| 装饰与装饰 | 2 | 两侧各自可写一圈 |
| 装饰与初始化光照 | 1 | 初始化读取中心的光源 |
| 装饰与光照 | 2 | 光照读取邻圈，装饰写入邻圈 |
| 两个带结构引用的装饰 | 不限 | 结构模板缓存和起点 |

原邮箱只登记上一次使用各位置的 Future。相交任务在前一个 Future 完成后才提交到原后台池。照明以光照引擎返回的 Future 完成为界。测试实例只生成固定区域，依赖表归本次 ChunkMap 所有。

## 整合包反例

《落幕曲》1.6.8 的 AcJpkR 中，按 EMPTY 状态取得的邻圈外区块有 781,398 次。它们包括 YUNG’s Bridges 的 BridgePlacement 经 PlacementContext 读取方块，以及 iafdragonfix 的 ChunkBoundLevel 转发高度和方块查询。最远触及五格。这些查询能看到别的装饰任务写入的结果。该包保留原版装饰调度。

| 距中心的区块数 | 2 | 3 | 4 | 5 |
| --- | ---: | ---: | ---: | ---: |
| EMPTY 请求 | 283,933 | 260,632 | 222,271 | 14,562 |
