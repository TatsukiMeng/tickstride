# 三项世界生成优化的定点实测

2027-01-02，Minecraft 1.20.1 独立服，正式实现 `b5be468`。开启[结构选址、群系采样和方块读写](../../README.md#独立服务端优化)后，《落幕曲》1.6.8 四批目标区可 Tick 的平均总耗时缩短 3.88 秒。按[原始查询序列回放](queries.md#跳过零权重角点)，网格对齐的选址和相邻列受益最多。

## 四批区块的交付时间

每行左侧保留原组合，右侧加入 Tickstride 正式包。每侧启动三个独立进程。每轮预热一批，再合计四批耗时，表中列三轮算术平均值。目标区共 144 块，连同外围共 400 块。单位为秒，负值表示耗时缩短，百分比按原始纳秒计算。

<!-- site:matrix -->
| 原组合 | 可 Tick 原组合 / 加入后 | 耗时变化 | FULL 原组合 / 加入后 | 耗时变化 |
| --- | ---: | ---: | ---: | ---: |
| 纯 Forge | 7.004 / 6.429 | −8.21% | 8.943 / 8.230 | −7.97% |
| ModernFix | 5.637 / 5.417 | −3.90% | 7.060 / 6.927 | −1.88% |
| ModernFix + FerriteCore | 5.951 / 5.598 | −5.94% | 7.423 / 7.003 | −5.66% |
| ModernFix + FerriteCore + Noise Boost | 5.248 / 5.114 | −2.55% | 6.596 / 6.411 | −2.80% |
| ModernFix + FerriteCore + C2ME Forge | 5.162 / 4.489 | −13.03% | 5.431 / 4.818 | −11.30% |
| ModernFix + FerriteCore + ChunkOpt | 4.770 / 5.282 | +10.73% | 4.960 / 5.461 | +10.10% |
| 《落幕曲》1.6.8 | 23.638 / 19.763 | −16.39% | 31.576 / 27.003 | −14.48% |
<!-- /site:matrix -->

### 五组优化模组的增量

下表为每轮加装前后 400 个区块全部生成的耗时，单位为秒。两侧按 AB、BA、AB 的顺序启动，A 是原组合。

| 原组合 | 第一轮 | 第二轮 | 第三轮 | 加装后更快 |
| --- | ---: | ---: | ---: | ---: |
| 纯 Forge | 9.063 / 8.110 | 8.757 / 7.917 | 9.010 / 8.664 | 3 / 3 轮 |
| ModernFix | 7.111 / 7.060 | 7.064 / 6.813 | 7.006 / 6.909 | 3 / 3 轮 |
| ModernFix + FerriteCore | 7.801 / 7.097 | 7.264 / 6.912 | 7.205 / 7.000 | 3 / 3 轮 |
| ModernFix + FerriteCore + Noise Boost | 6.662 / 6.765 | 6.567 / 6.205 | 6.559 / 6.264 | 2 / 3 轮 |
| ModernFix + FerriteCore + C2ME Forge | 6.955 / 4.499 | 4.475 / 4.706 | 4.865 / 5.249 | 1 / 3 轮 |
| ModernFix + FerriteCore + ChunkOpt | 5.006 / 4.938 | 4.891 / 4.967 | 4.984 / 6.478 | 1 / 3 轮 |
| 《落幕曲》1.6.8 | 32.023 / 26.964 | 31.277 / 27.192 | 31.428 / 26.853 | 3 / 3 轮 |

纯 Forge、ModernFix、ModernFix + FerriteCore 三轮都更快。加上 Noise Boost 后，第一轮慢 1.53%，后两轮分别快 5.52% 和 4.49%。

**C2ME Forge 组合的平均总耗时最短，三轮方向有分歧。** 两侧都使用 5 个世界生成工作线程。第一轮原组合用了 6.955 秒，加入 Tickstride 后缩短 35.31%。后两轮原组合只用 4.475 和 4.865 秒，加入后分别增加 5.15% 和 7.90%。另一次启动在预热期间出现 C2ME Storage 区块读取超时，未开始计时，保留在本机目录 `tKSpVU`。

ChunkOpt 组合前两轮相差不到 80 毫秒。第三轮从 4.984 秒升到 6.478 秒，三轮平均增加 10.10%。

### 落幕曲的四批负载

各区列三轮平均值。括号内是每批起点的区块坐标。

| 场景 | 目标区基线 / 开启后 | 外围 FULL 基线 / 开启后 | FULL 变化 |
| --- | ---: | ---: | ---: |
| 雪林村庄 (10230, 9994) | 4.813 / 3.922 | 6.286 / 5.113 | -18.65% |
| 地下密室 (10065, 9993) | 5.124 / 3.539 | 6.416 / 4.519 | -29.56% |
| Void Blossom 地下建筑 (10314, 9987) | 3.589 / 2.737 | 4.359 / 3.504 | -19.63% |
| 深渊裂谷 (14303, 16348) | 10.111 / 9.565 | 14.515 / 13.867 | -4.47% |

## 时间省在哪里

同阶段并发执行的区间取并集。各列为三轮平均覆盖时间，单位为秒。不同阶段可以重叠。

| 阶段 | 每轮事件数 | 纯 Forge 基线 / 开启后 | 《落幕曲》基线 / 开启后 |
| --- | ---: | ---: | ---: |
| 结构起点 | 4,096 | 0.661 / 0.391 | 6.338 / 2.783 |
| 群系 | 1,024 | 1.142 / 1.030 | 1.256 / 1.106 |
| 噪声 | 784 | 4.481 / 4.349 | 9.205 / 8.680 |
| 地表 | 784 | 3.513 / 3.280 | 8.384 / 7.296 |
| 雕刻 | 784 | 0.669 / 0.655 | 0.571 / 0.527 |
| 装饰 | 576 | 1.640 / 1.494 | 14.844 / 14.719 |

### 首轮结构事件回放

《落幕曲》在两组中发起相同的 2,912 次选址查询。1,776 次高度查询从 2.884 秒降至 1.405 秒，1,136 次整列查询从 1.916 秒降至 0.291 秒。预估地表计算从 119,984 次降至 16,066 次。地下密室在区块 (10054, 10009) 的一次失败选址涉及 608 列。该区块的起点阶段从 975.0 毫秒降至 75.9 毫秒。开启后耗时最长的起点是雪林村庄 (10233, 9997)，耗时 399.3 毫秒。

**深渊裂谷仍受结构放置限制。** 两组均有 66,926 次顶层放置，其中 `alexscaves:ocean_trench` 有 10,404 次，累计从 11.472 秒变为 11.892 秒。其他三批装饰合计从 3.401 秒降至 3.010 秒。继续研究大型结构时，先从已有放置事件和 CPU 栈分离部件遍历与实际方块访问。

## 生成内容与重进

七组分别对照各自的 144 个目标区块，噪声填充方块、生成高度图、流体后处理、地表、雕刻、群系和结构均与基线一致。装饰后的[已知随机波动](queries.md#选区依据)直接忽略。

纯 Forge 和《落幕曲》另做重进验证。正常停服后复制存档，移除测试 JAR，用正式包重新加载四个区域，每个区域从存档选三处方块在游戏内核对。两个环境共 24 处全部一致。再次保存后，两个环境的目标区块仍全部为 FULL，高度图与方块实体的类型、坐标不变。纯 Forge 有 2 个结构起点、67 个方块实体，整合包有 15 个起点、254 个方块实体。

重进前后，结构引用的集合相同。雪林村庄的 149 个部件中有 27 个拼图部件的包围盒只改变了最高 Y。生成时 `JigsawPlacement` 为后续连接向上扩展空间，读取时 `PoolElementStructurePiece` 按模板、位置和旋转重建包围盒。部件数量、位置和旋转均不变。

## 复现与原始记录

沿用[定点选区、预热和机器配置](queries.md#选区依据)，种子 20261231，视距与模拟距离均为 4。Forge 47.4.32 堆 1 至 4 GiB。整合包用 Forge 47.4.0，堆 1 至 9 GiB，保留 ModernFix 5.21.0、FerriteCore 6.0.1、Noise Boost 1.2.2 和 Alex’s Caves 2.0.1。

五组优化模组使用默认配置。版本为 ModernFix 5.29.2、FerriteCore 6.0.1、Noise Boost 1.2.2、C2ME Forge 0.2.0-forge.9.9.6、ChunkOpt 1.2 与 Architectury 9.2.14。保留各组首轮报告，再按 BA、AB 补齐两轮。补测复用首轮保存的正式包、上游模组和实验组探针。各轮串行执行，按原设置开启阶段录制与地形核对。调试日志显示，五组都加载了结构选址、群系和方块读写的 Mixin，C2ME Forge 组还加载了编译树适配。

```sh
./dev gradle packArtifact
jar=targets/1.20.1/forge/build/pack/tickstride.jar
./dev benchmark suite worldgen --sites --verify-noise "$jar"
./dev benchmark suite worldgen --sites --verify-noise --detail --pack closing-song "$jar"
```

复现 C2ME Forge 组合时，将三个变量指向对应的上游 JAR，`REF` 取第一条命令输出的报告目录。其他组合按表格替换两侧的上游 JAR。第二轮先启动加装组，核对时沿用首轮基线快照。第三轮按原顺序执行。

```sh
./dev benchmark suite worldgen --sites --verify-noise "$modernfix" "$ferritecore" "$c2meforge"
./dev benchmark suite worldgen --sites --verify-noise "$modernfix" "$ferritecore" "$c2meforge" \
  --reference "$REF" "$jar"
```

本机 `.local/reports/worldgen-<后缀>/` 保留阶段 JFR、快照和存档。整合包两侧另用相同的本机 Java 探针记录 `columns.tsv`。早期基线用 `areas.tsv` 指定四个起点，和 `--sites` 对齐。

| 环境 | 第一轮 A / B | 第二轮 A / B | 第三轮 A / B | 重进副本 |
| --- | --- | --- | --- | --- |
| 纯 Forge | UiFlhk / 9PD5zg | fzCVDC / JZMDbg | 4OWjZE / CiURHi | reload-9eDS7K |
| ModernFix | IVXUuq / 2F3Jvh | wkO7mH / xzWSIs | IBMk4M / 8p56Zb | — |
| ModernFix + FerriteCore | XG0BHr / Sh182O | xIhm2q / QKG8k5 | ABM7eq / zMR0YZ | — |
| ModernFix + FerriteCore + Noise Boost | ZINEuq / 6KefWY | 8O2c3v / IWaWAx | HZL6aw / 3fT0ep | — |
| ModernFix + FerriteCore + C2ME Forge | GyF9CG / H3hoJZ | DoPl2U / LCi2rG | vtMhsL / cMYCPT | — |
| ModernFix + FerriteCore + ChunkOpt | K141si / 8IfvSO | azsXUl / 8x8NxW | bsYIDw / rWVQxI | — |
| 《落幕曲》1.6.8 | b3gJtI / aYhNdh | gtl6FK / CONAkY | 3DlHiy / ATFtHl | reload-KPimaP |

独立进程的[三对组件对照](queries.md#三项一起开启)与[上游兼容实测](queries.md#与上游组合)分开记录。此轮覆盖服务端生成、保存和重进，未测客户端联机。
