# 结构如何影响噪声

Forge 1.20.1 结构与 NOISE 有两次交互。选址阶段查询未生成地形的高度或整列方块。区块填充时，根据附近结构调整密度。前者不会读取已经装饰好的地形。

## 结构修正范围

Beardifier.forStructuresInChunk 收集能影响中心的刚性部件与拼图连接点。Forge 的 PieceBeardifierModifier 可以提供自定义包围盒、地面偏移和调整类型。计算时用收集后的值。每个点按原部件顺序累加，随后才是连接点。两组迭代器在每次计算后都回到开头。

将部件包围盒最低 Y 加地面偏移记为 g。下表给出可能产生非零贡献的保守范围。

| 调整 | 竖直距离 | 需要计算的 Y |
| --- | --- | --- |
| NONE | 无 | 无 |
| BURY | (Y − g) / 2 | 距离达到 6 就为零，保留 [g − 12, g + 12) |
| BEARD_THIN | Y − g | 核索引为距离加 12，保留 [g − 12, g + 12) |
| BEARD_BOX | max(0, g − Y, Y − maxY) | [g − 12, maxY + 12) |
| 拼图连接点 | Y − 连接点地面高度 | 以该高度为中心，向下 12 格、向上 11 格 |

`--bands` 在原版 Beardifier 上遍历一次，合并包围范围并复位迭代器。只有与范围相交的单元才计算全部结构修正。范围外仍加正零，保留符号。高空截断面必须同时高于结构上界与水位上界。用密度核对覆盖含结构单元和范围外单元。

## 结构的单列查询

NoiseBasedChunkGenerator.getBaseHeight 用高度图的判定函数找第一个满足条件的位置，返回其上方高度。未命中返回最低建造高度。getBaseColumn 需要整列方块。两者都用 iterateNoiseColumn，将高度范围裁到 LevelHeightAccessor，按 floorDiv 和 floorMod 取得所在单元与 X、Z 偏移，创建水平只有一个单元的 NoiseChunk。无结构修正、无旧世界混合。左右切片共求四列角点。遍历时每层只访问同一 X、Z 的八个点。

`--columns` 对匹配原版最终密度的单列，只算缓存里将被读取的八个点。底层插值仍走原函数的 fillingCell 分支，取值和停止条件沿用原循环。四列切片也按[边界列](README.md#相邻区块共享切片边界)的条件复用。核对时同时用原版填满缓存并逐位比较八个点。

[C2ME 的结构查询分析](https://github.com/SebastianDanielFrenz/c2me-forge/blob/forge/1.20.1/docs/structure-starts-cost.md)在生成器内按线程复用高度查询。`--heights` 在同一生成器按随机状态、X、Z、判定函数身份和高度范围查表，单独测量跨线程复用。整列方块查询保持原行为。核对时仍计算每次命中的真实高度。

## 密集选址的重复计算

Forge 1.20.1 的 STRUCTURE_STARTS 在 worldgen 邮箱内同步完成。候选在 `Structure.generate` 中读取地形，可能在创建任何部件之前失败。拼图继续用高度调整连接点。两处都会挡住后面的起点。区块取得起点后，STRUCTURE_REFERENCES 才为附近区块建立引用。

- 高度与整列都在 `iterateNoiseColumn` 创建独立的 NoiseChunk。四个水平角点各有 49 层，标准主世界每层有八个插值器。相邻单元共有两个角点。同一随机状态的路由决定插值器的内容和排列。
- 选中单元时 `CacheAllInCell` 先填满 128 个密度，再按 Y 递减查询材料。含水层会对周围多列取 `preliminarySurfaceLevel`，它将 X、Z 向下对齐四格，从最高处每八格求一次未加锯齿的初始密度，首次超过 0.390625 时返回该 Y，否则返回 Integer.MAX_VALUE。原缓存随这一列销毁。
- `getBaseHeight` 返回判定首次成立的 Y 加一，空结果由调用方取最低高度。水能满足 WORLD_SURFACE_WG，不能满足 OCEAN_FLOOR_WG。`getBaseColumn` 返回独立可写数组，写入只影响这一份结果。负坐标的单元按向下取整定位。

《落幕曲》1.6.8 的[固定区域](../../../../../scenarios/worldgen/queries.md)测到 1,136 次整列读取只涉及 193 个水平单元。CPU 采样中，选址的 1,563 个单列样本有 1,016 个在切片、360 个在含水层，其中 294 个在预估地表。按[worldgen/0009](../../../../specs/worldgen/0009-terrain-queries.md)分别测重复高度、角点和预估地表。

[C2ME Forge 的实现](https://github.com/SebastianDanielFrenz/c2me-forge/tree/5f825080b71fa7aee90bb694e0e8e36ffb8f5333/c2me-opts-worldgen-vanilla/src/main/java/com/ishland/c2me/opts/worldgen/vanilla/mixin)在 height_cache 按线程、生成器和判定缓存高度，在 preliminary_surface 共享预估地表。对照保留它的调度和密度实现，检查剩余整列机会。Noise Boost 在含水层内缓存候选点，仍会调用预估地表。

## 独立服的单列路径

`GeneratorMixin` 在 getBaseHeight 与 getBaseColumn 内复用标准主世界的结果。每份 RandomState 在 4×8×4、Y 范围为 [−64, 320) 且密度函数属于原版时建立 ColumnCache。生成设置必须是同一对象，裁剪查询及生成器子类保留原计算。完整坐标和判定函数共同决定高度键。方块列保存私有副本，命中时再给调用者独立数组。

`ColumnSampler` 复用同坐标的八个插值器角点列。匹配最终密度表达式时，每个单元只计算目标列的八点。高度判定从顶部向下，先计算 Y=32 到 320 的 37 层角点。进入 Y=31 前以原始上下文补全两侧切片。预估地表仍按完整世界高度求值。整列直接使用全部 49 层。

高度查询的水平权重是单元内偏移除以 4。X 偏移为零时，东侧两列对目标点的插值权重为零。Z 偏移为零时同理可省去南侧。两轴都对齐时只取西北角。负坐标也用低两位求偏移。装饰前的定点查询中，1,776 次高度请求有 711 次两轴都对齐，按坐标可以省掉 37.4% 的角点请求。整列专用对象会给同一单元的其他位置使用，仍填满四个角点。

每份缓存最多有 1,024 个高度、256 个方块列、512 个角点列和 8,192 个预估地表。角点数组最多约 1.53 MiB。另存 16 个整列用的 NoiseChunk，按单元在区块内的位置选槽。相同单元复用密度图与含水层，取走槽位后独占计算对象，停止插值后才归还。并发请求取不到时自行计算，不等另一个线程。

C2ME Forge 0.2.0-forge.9.9.6 的 CellProof 在 `selectCellYZ` 接管 `fillArray`。它只在整区块填充时开启高空判断，单列仍调用传入的密度函数。单列优化在读取单元的 `noiseFiller` 时提供只填八点的函数，保留上游对 `fillArray` 的调用。整区块和不匹配的表达式仍取原函数。

同一发布包的密度编译器把地形和外层结构加法分别编译。Forge 加载了 `c2meforge` 时，通过可选的 `IDfcTree` 接口读回原表达式与插值器。地形必须来自这份随机状态的最终密度，五个输入必须依次是此单元的地形、细洞开关、厚度和两条脊线插值器，外层只加结构项。满足条件时直接调用已编译的函数计算八点。[组合实测](../../../../../scenarios/worldgen/queries.md#与上游组合)记录了冲突位置与改动前后的开销。

[逐步测量](../../../../../scenarios/worldgen/queries.md#单列优化的逐步取舍)区分稀疏高度和密集读取。开发服 GameTest 对照原始生成器子类，覆盖分段补齐、可写列隔离、不同种子、裁剪范围、槽位冲突及四路并发。
