# 单列、群系与方块读写的定点对照

## 只测一个组件

```sh
./dev gradle packArtifact
jar=targets/1.20.1/forge/build/pack/tickstride.jar
./dev benchmark suite worldgen queries columns --disable columns "$jar"
./dev benchmark suite worldgen queries columns "$jar"
```

将 `columns` 换成 `biomes` 或 `blocks` 可单测群系或方块访问。去掉组件名时一次启动测完三组。纯 Forge 使用新实例，进入第 20 Tick 后用独立输入预热两次、测量三次。输出位于 `.local/reports/worldgen-queries-*/queries.json`。每个进程只取一份中位数。

| 组件 | 每次测量的输入 | 计时范围 |
| --- | --- | --- |
| 单列 | 128 个分散海床高度、64 个坐标各四次地表高度、连续 16×16 列 | 分开计时，整列读完 384 个方块 |
| 群系 | 16 个半径 24 的立方体，连续和离散位置各 1,048,576 次 | 实际群系源的范围查询，生成区域的方块位置查询 |
| 方块 | 临时 3×3 区块方阵，中心纵向交替写石头与水 1,048,576 次，读 8,388,608 次 | 真实 WorldGenRegion 和 ProtoChunk 调用，含高度图和流体计数 |

## 选区依据

Apple M4，10 核，32 GiB，Temurin 17.0.21，种子 20261231。《落幕曲》1.6.8 使用 Forge 47.4.0、ModernFix 5.21.0、Noise Boost 1.2.2，堆 1 至 9 GiB。测试服先生成从区块 (10000, 10000) 开始的 6×6 区域预热。随后四批分别请求 6×6 个目标，等待各自外围 10×10 达到 FULL。

| 批次起点（区块 X, Z） | 触发的工作 | 高度查询 | 整列查询 | 整列不同坐标 | 整列水平单元 |
| --- | --- | ---: | ---: | ---: | ---: |
| 10230, 9994 | 雪林村庄，149 个部件 | 616 | 236 | 236 | 66 |
| 10065, 9993 | 地下密室选址 | 348 | 717 | 339 | 69 |
| 10314, 9987 | Void Blossom 地下建筑 | 477 | 180 | 124 | 55 |
| 14303, 16348 | 深渊裂谷，大量跨区块放置 | 335 | 3 | 3 | 3 |

原始目录均在 `.local/reports/worldgen-<后缀>/`。以下诊断用于选题。

- `Cicktd` 在通常四批中记录 3,180 次结构尝试、120 个有效起点。排除 Alex’s Caves 后，19 个命名空间的 139 种结构共用 3.429 s 查询高度或方块列，占这些结构尝试耗时的 70%。`hJaAKj` 另测三类建筑和六种特殊群系，区块 (10054, 10009) 的一次失败选址取了 608 列，耗时 972 ms。
- `9cG0zd` 固定上表四批，开启测试 JAR 的 surface、sky、bands，按 1 ms 采集 CPU 栈。1,563 个选址单列样本中，切片 1,016 个、含水层 360 个、选单元 97 个。地表与装饰共用的 BiomeManager.getBiome 有 1,850 个样本。WorldGenRegion 读取方块有 1,563 个样本，写入有 1,410 个。各调用栈包含子调用。
- `b3gJtI` 在原包调度和噪声实现上按相同区域采集 `columns.tsv` 与阶段 JFR，记录进入 getBaseHeight 和 getBaseColumn 的坐标、类型、耗时及预估地表计算次数。上表按位置归组。高度合计 2.884 s，整列合计 1.916 s。预估地表计算 119,984 次。4,096 个起点阶段串行合计 6.458 s，最慢的 (10054, 10009) 用了 975 ms。地表合计 8.217 s，装饰合计 15.187 s。

纯 Forge 在这四个区域的两次基线（`UiFlhk`、`K2JbvS`）装饰后相差 19,240 个方块。约两万处同类雪层、岩石和植被波动直接忽略，不以差异总数触发复测。

对应组件见[结构选址](../../docs/research/modules/worldgen/noise/structures.md)、[群系采样](../../docs/research/modules/worldgen/biomes/README.md)与[方块读写](../../docs/research/modules/worldgen/blocks/README.md)。
