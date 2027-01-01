# 洞穴雕刻的调度与写入

Minecraft 1.20.1 Forge 47.4.32，默认主世界。[区块生成](../README.md)进入 CARVERS 之前，中心区块必须完成 SURFACE，第一圈邻区需要 BIOMES，更外圈需要 STRUCTURE_STARTS。

1. `ChunkMap.scheduleChunkGeneration` 在依赖就绪后提交任务。原版由优先级排序器和 worldgen 邮箱决定执行次序。已有雕刻结果走加载分支。新生成由 `ChunkStatus.generate` 开始计时。
2. `ChunkStatus.CARVERS` 构造只能向中心写入的 WorldGenRegion。新旧区块交界处，Blender 先给雕刻掩码加上保护范围。
3. `NoiseBasedChunkGenerator.applyCarvers` 复用中心区块的 NoiseChunk 和含水层，创建本次调用的随机源和 CarvingContext，取得 AIR 雕刻掩码。按 X、Z 遍历半径 8 的 289 个候选起点。每个起点按群系取雕刻器列表，按种子加列表下标和起点坐标重置随机源，先判断是否起挖，再处理与中心相交的部分。
4. `WorldCarver.carveBlock` 检查可替换方块和含水层，写回中心区块，登记流体后处理。洞穴切到表层时可通过 `topMaterial` 修复下方泥土。执行结束后原 Future 发布状态，FEATURES 等相邻一圈也完成雕刻才可开始。

## 为什么先拆出一个串行邮箱

多个中心共享候选起点。`ChunkAccess.carverBiome` 首次查询会写入普通字段，后续直接复用。保持同一实验服内所有测量批次的雕刻任务串行，允许它们和其他中心的地表任务重叠。对比 [C2MEF 与 ChunkOpt](../scheduler/upstream.md) 的多阶段并发，单独测出解除 worldgen 邮箱占用的收益。

在 ModernFix 5.29.2 加地表并行的三轮记录 qaO5zr、mq46KU、uDsGvx 中，按坐标配对 784 次地表结束和雕刻开始。各轮间隔中位数为 10.74、9.71、9.42 ms，雕刻自身中位数为 0.67、0.64、0.62 ms。间隔也含依赖等待，按[调度实验](../../../../specs/worldgen/0001-scheduler.md)直接测量提交后的排队。
