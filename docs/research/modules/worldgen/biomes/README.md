# 群系在生成期间如何被查询

Forge 1.20.1 中，结构选址、区块填充与方块位置查询使用不同输入。按[固定区域采样](../../../../../scenarios/worldgen/queries.md)分开衡量三条路径。

## 结构选址与气候参数

起点任务同步调用 `BiomeSource.getBiomesWithin`。中心加减半径后按四格向下取整，包含两端，依次遍历 Z、X、Y，逐点交给实际群系源，结果放进新集合。一个水平位置会连续访问多个高度。自定义结构也能直接逐点调用。

`MultiNoiseBiomeSource.getNoiseBiome` 让 `Climate.Sampler` 将四格坐标转回方块坐标，依次求温度、湿度、大陆性、侵蚀、深度与怪异度。六个值先转 float 再量化。原版主世界的五个二维偏移噪声只取决于 X、Z。深度还取决于 Y。随机状态构造普通采样器时会展开密度缓存标记。

`Climate.ParameterList.findValue` 搜索包含偏移项的七维参数树。从本线程上次命中的叶子开始，只在距离严格变小时更新。即使输入相同，跳过一次搜索也可能影响下一次等距选择。

## BIOMES 与方块位置

后台 `doCreateBiomes` 复用区块的 NoiseChunk，应用混合及旧区块升级规则。区块节按 4×4×4 个采样点填充群系调色板，使用带区块缓存的气候采样器。原版写入的群系是这一层的输出。

地表、雕刻和装饰还会调用 `BiomeManager.getBiome`。三个坐标分别减二，用算术右移两位取单元，低两位得到单元内位置。按 X、Y、Z 从高位到低位枚举八个角点，用混淆后的种子和角点坐标计算偏移。平方距离按 Z、Y、X 累加，严格变小时才换点。最后只对胜出的坐标调用一次 `NoiseBiomeSource.getNoiseBiome`。雕刻可以通过 `withDifferentSource` 更换读取来源。

## 取舍与对照

《落幕曲》定点 CPU 采样中，1,850 个方块群系查询样本有 1,549 个来自地表，1,265 个落在角点距离，638 个落在取模。气候路径另有 384 个样本来自选址范围查询。Noise Boost 1.2.2 将 MultiNoiseBiomeSource 的查找重定向到 FastBiomeGen，Citadel 在原入口执行附加条件。保留两者与原树搜索，用[worldgen/0010](../../../../specs/worldgen/0010-biome-sampling.md)对照角点计算和二维噪声各自的增量。
