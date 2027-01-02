# 生成区域的方块读写

Forge 1.20.1 的 WorldGenRegion 持有本次阶段任务已取得的区块方阵。中心位于列表中点。相邻装饰任务可以先后访问同一方块，后一次必须看到前一次的写入。[调度与范围](../README.md#依赖半径与写入范围)决定每个阶段能读写哪些区块。

## 读取

1. `getBlockState` 和 `getFluidState` 按 X、Z 向下取整到区块。默认请求 EMPTY。`getChunk` 检查首尾边界，按相对 X 加相对 Z 乘边长取列表项，再比较所需状态。显式状态不足或越界时，宽松请求返回 null，严格请求走原异常。
2. `ProtoChunk` 在世界外返回 VOID_AIR 或空流体，空节内返回 AIR 或空流体。普通位置按区块节和局部坐标读取调色板。代理区块和已经完成的区块有自己的读取方法。
3. PalettedContainer 按区块节内的 Y、Z、X 计算索引，读取一次 `volatile data`。用其中的位存储查 ID，再向同一份数据里的调色板调用 `valueFor`。方块从单值扩到 4 位线性表，再到 5 至 8 位哈希表，超过 256 种时改用全局 ID。群系共用这条读取路径，扩容阈值由自己的策略决定。
4. 状态、流体、调色板及空节标记都可能在下次调用前改变。可复用的部分是区域内的区块定位。JIT 日志中，中心定位和区块节读取都已内联，调色板的 `valueFor` 仍走接口调用。

## 写入

`WorldGenRegion.setBlock` 先用 `ensureCanWrite` 检查半径和升级世界可写高度，再定位区块。ProtoChunk 处理高度范围和空节写空气，其他写入通过 LevelChunkSection 改调色板，维护非空气方块、随机 Tick 与流体计数。达到 INITIALIZE_LIGHT 后还要更新光照。

写入时使用区块已有状态的 `heightmapsAfter`。到 SURFACE 为止维护两张生成高度图，从 CARVERS 起维护四张游戏高度图。先收集缺失类型并一次补齐，再按枚举顺序调用每张图的 update。写入低于顶层两格及更深时直接返回，移除最高方块时沿列向下找新高度。

区块将旧值交回区域。区域调用状态变更通知，处理方块实体或 DUMMY 标签，并按需要登记后处理。即使写入同值也保留这条路径。正常停服和重进核对保存结果。

## 共存与取舍

[固定区域采样](../../../../../scenarios/worldgen/queries.md)中，1,563 个 getBlockState 样本有 416 个涉及 getChunk，294 个涉及 iafdragonfix 在外层增加的检查。写入的 1,410 个样本有 974 个在 ProtoChunk.setBlockState。C2ME Forge 源码 `5f82508` 的 block_access 直接替换 ProtoChunk 的读取，发布包 0.2.0-forge.9.9.6 没有这一项。Noise Boost 在整块噪声填充中直接操作区块节。

按 [worldgen/0011](../../../../specs/worldgen/0011-block-access.md)保留调用者检查和区块实际读写。独立服通过三个调用点缩短访问路径。

- `RegionMixin` 只处理原版 WorldGenRegion 两参数 getChunk 内的 EMPTY 请求。坐标与中心一致时取现有引用，邻区和显式阶段请求保留原查询。外层 getBlockState 和 ensureCanWrite 仍执行。
- `PaletteMixin` 把线性表和哈希表的 valueFor 分到独立调用点，实际读取仍交给各自的方法。单值、全局和其他调色板走接口调用。已加载区块也共用这项优化。
- `ProtoChunkMixin` 在写入和光照处理后查找本阶段需要的高度图。齐全时每张只取一次，按枚举顺序调用原 update，交给后续循环的待处理集合为空。有缺图或类型组合改变时，整组交还原循环。

[组件对照](../../../../../scenarios/worldgen/queries.md#方块访问的取舍)保留中心定位、调色板分派和高度图查找。每个 ProtoChunk 额外存储高度边界没有改善读取，已舍弃。
