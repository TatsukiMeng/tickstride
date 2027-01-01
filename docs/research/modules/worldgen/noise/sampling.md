# 梯度噪声采样

Forge 1.20.1 的[角点切片](README.md)里，地形主体的 BlendedNoise 和洞穴的 NormalNoise 最终都调用 ImprovedNoise。相同的内核也用于群系、地表、雕刻和结构选址的列高查询。

## 每次采样做什么

1. NormalNoise 组合两套 PerlinNoise。每套按倍频依次累加非空 ImprovedNoise 的返回值。倍频有各自的输入和输出缩放，使用 wrap 控制远坐标精度。BlendedNoise 则先用 8 个倍频求混合比例，再按比例选择低限、高限或两者的 16 个倍频。
2. ImprovedNoise 加上本实例随机生成的三轴偏移，按 floor 得到网格坐标与局部坐标。BlendedNoise 能按垂直步长调整点积使用的局部 Y。平滑权重仍使用调整前的 Y。
3. 从 256 项置换表按 X、Y、Z 做三级寻址，依次得到两个、四个、八个索引。末级低四位选取 16 个梯度之一。每个角点按 X、Y、Z 顺序算点积。三个平滑权重和八个点积经 lerp3 得到结果。带导数的调用有独立实现。

## 实现对照

Noise Boost 1.2.2 在创建 PerlinNoise 时收集非空倍频和缩放参数。C2ME Forge 0.2.0-forge.9.9.6 的数学模块还改写了 ImprovedNoise。两项需分别比较。

`--gradient` 将置换表的末级直接展开为三组分量，按最终下标读取，省掉依赖上一次读取的梯度寻址。每个 ImprovedNoise 增加三组 256 个 double，原表保留给 X、Y 和带导数路径。保留原坐标分解、负坐标取整、Y 调整和点积顺序。核对时让同一实例的原方法计算相同的四个局部参数，逐位比较。
