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
