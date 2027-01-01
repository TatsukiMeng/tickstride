# 主世界地表规则

Minecraft 1.20.1 Forge 47.4.32。沿[区块生成流程](../README.md)进入 SURFACE。[调度器](../scheduler/README.md)决定任务何时执行，本组件决定每列要做多少次判断。

## 从区块到方块

1. `NoiseBasedChunkGenerator.buildSurface` 取得中心区块的 NoiseChunk、群系查询器和生成设置中的 RuleSource。`SurfaceSystem.buildSurface` 为这次调用创建 Context，将规则树绑定到该上下文。
2. 遍历 16×16 列，按 WORLD_SURFACE_WG 查询顶点群系。侵蚀恶地先补柱子，再读取列高。`updateXZ` 更新地表深度并使列缓存失效。
3. 从列顶向下扫描。空气清空上方石层和水位记录，流体记录水位。进入石层时向下预读到首个非石方块，取得距底部的深度。每个固体都调用 `updateY` 更新深度、水位、Y 和延迟查询的群系。
4. 只有生成器默认方块进入根规则。序列按顺序返回首个非空结果，BlockColumn 写回中心区块，含流体的结果登记后处理。冰冻海洋最后补冰山。后续雕刻使用独立的 `topMaterial` 入口。

## 哪些判断可以省

`SurfaceRuleData.overworld()` 的根序列依次尝试底部基岩、预估地表以上的群系规则、深板岩。列阈值 H 来自 `Context.getMinSurfaceLevel()`，用四个预估高度插值，加上地表深度再减 8。判定包含 Y 等于 H 的位置。

| 区间，按表顺序判断 | 返回结果 | 原因 |
| --- | --- | --- |
| Y 小于生成下界加 5 | 原规则 | 保留基岩及其渐变优先级 |
| Y 在 1 到 7 之间 | 原规则 | 深板岩渐变按坐标取随机数 |
| Y ≥ H | 原规则 | 群系规则可能优先写入 |
| Y ≤ 0 且 Y < H | 深板岩 | 渐变条件恒真 |
| Y ≥ 8 且 Y < H | 空结果 | 三项均不命中 |

保留原列扫描、深度、随机数和方块写入顺序。对未知规则树直接用原实现。换版本时重新核对根序列和渐变边界。

## 与 ModernFix 分工

核对 [ModernFix 5.29.2](https://modrinth.com/mod/modernfix/version/GFNpglP1) Forge JAR。默认启用的 `worldgen_allocation` 在 Context 内复用 PositionalBiomeGetter，并优化规则序列遍历。`optimize_surface_rules` 收集邻区可能出现的群系，缓存查询并预读方块列。`BiomeConditionSourceMixin` 在候选群系全部命中或全部不命中时直接返回常量条件，只有部分命中才逐点判断。[单独关闭地表补丁的对照](../../../../../scenarios/worldgen/surface/README.md)支持保留地表优化。Tickstride 的[高度短路实验](../../../../specs/worldgen/0002-surface-rules.md)没有缩短整批就绪时间。
