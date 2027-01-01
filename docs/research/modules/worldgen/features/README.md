# 区块装饰与特征放置

Minecraft 1.20.1，Forge 47.4.32。沿[区块状态](../README.md)进入 FEATURES，先区分结构的选址与实际写入。这里的结构起点和部件布局来自 STRUCTURE_STARTS。

## 何时可以写

中心和相邻一圈须完成 CARVERS，更外圈提供群系和结构依赖。原版由 worldgen 邮箱串行执行。任务开始后，`ChunkStatus.FEATURES` 用最高非空区段向下扫描每列，初始化四种高度图，创建写半径为 1 的 WorldGenRegion，再调用 `ChunkGenerator.applyBiomeDecoration`。最后 `Blender.generateBorderTicks` 处理新旧边界，任务完成才发布状态。已有结果走加载路径。

`WorldGenRegion.ensureCanWrite` 允许邻圈内写入。两个中心间隔两个区块，仍可能争用中间区块。直接写区块节、结构起点的可变字段、模组回调和跨区读取还受各调用方约束。即使按位置分组能让同组写集不相交，改变组间次序也可能改变后放置的树、矿物和容器。

## 如何决定顺序

1. 取中心区块左下角，按结构注册顺序分组。收集九个区块内所有区块节调色板中的群系，和当前群系源的候选集合取交集。生成器在 `featuresPerStep` 复用 FeatureSorter 根据群系特征列表建立的顺序。
2. `WorldgenRandom.setDecorationSeed` 用世界种子和起始方块 X、Z 生成本区种子。遍历装饰步骤，每步先做结构，后做普通特征。结构按本步列表序号设种子，即使没有相交起点也占一个序号。每个相交的 `StructureStart.placeInChunk` 遍历与中心边界相交的部件，调用 postProcess 和结构的 afterPlace。
3. 对每个相关群系，通过生成器取得该步骤的特征集。用步骤内索引去重、升序排列。普通特征的种子使用原始索引，跳过其他群系的特征不改变该索引。结构与特征开始前更新正在生成的对象，失败时崩溃报告带有对象、中心和装饰种子。
4. `PlacedFeature.placeWithBiomeCheck` 建立带顶层特征的上下文。每个 modifier 按顺序 flatMap 候选位置。末端每得到一个位置就执行 `ConfiguredFeature.place`，之后才生成下一个位置。只要有一次成功，整次调用返回真，其余位置仍需执行。嵌套特征可用不带顶层对象的 place 路径。
5. 常见矿物链先按 Count 或 Rarity 决定次数，再按方块 X、Z、Y 采样位置，BiomeFilter 在三维位置查询真实群系及其特征集合。Feature 在允许写入的坐标上执行具体算法，详见[矿脉](ore.md)。

## 怎么测

[装饰实验](../../../../specs/worldgen/0004-decoration.md)以实际方法调用为边界。整段装饰包含候选收集、排序、结构与特征，外层 FEATURES 还含高度图与边界更新。逐个注册名比较调用次数、返回成功的次数、随机源计数及耗时。按顶层调用归属嵌套工作，避免相加两次。

[上游调度](../scheduler/upstream.md)可把等待写入阶段事件。在这种组合里，以真正执行 applyBiomeDecoration 的区间计算并发。按种子、区块、特征核对生成顺序与实际写入，跨轮差异按[固有波动](../../../../../scenarios/worldgen/scheduler/variation.md)定位。

## 放置修饰器

矿物常用四步组合。CountPlacement 的数量由 IntProvider 采样，RarityFilter 用一次 nextFloat 决定生成零次还是一次。之后每个位置从原点开始，InSquarePlacement 依次抽 X、Z 偏移，再由 HeightRangePlacement 抽 Y，或由 HeightmapPlacement 读取该列高度。高度图结果不高于最低建造高度时丢弃。最后执行 BiomeFilter，保留通过的坐标。

`--placement` 只对上述精确顺序融合循环。调用原 count、shouldPlace 和高度提供器，每次通过群系检查就立即执行一次配置特征。放置可能消耗随机数或改变下一次查询到的高度，所以不能先将所有位置收集成数组。其他组合继续走原 Stream。

核对时把本次修饰器请求的随机位数和值交给原版 getPositions 重放，依次比较数量、每个候选点和过滤结果。调用配置特征时使用原随机源，所有方块只写一次。

[装饰调度](scheduling.md)区分跨区访问、共享模板和照明依赖，记录独立调度的适用范围。

[植被和嵌套放置](vegetation.md)记录选择器、随机斑块和数据包重复放置的执行顺序。
