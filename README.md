# Tickstride

Tickstride 是 Minecraft 服务端性能优化模组。世界生成时，它会复用建筑选址和群系采样的计算结果，加快区块内的方块读写。

[官网](https://tatsukimeng.github.io/tickstride/) · [安装指南](https://tatsukimeng.github.io/tickstride/docs/) · [配置参考](https://tatsukimeng.github.io/tickstride/config/) · [性能实测](https://tatsukimeng.github.io/tickstride/bench/worldgen/)

## 组件实测

结构选址、群系采样和方块读写只占世界生成的一部分。下面在纯 Forge 上固定输入，对比同一份 JAR 关闭和开启三项优化时的每批耗时。点击组件名可看测试工作量、原值和逐轮结果。

<!-- site:components -->
Tickstride `b5be468` · Forge 47.4.32 · 每侧 3 轮均值

| 组件 | 各项查询的耗时变化 |
| --- | --- |
| [结构选址](https://tatsukimeng.github.io/tickstride/bench/worldgen/components/columns/) | 稀疏高度 −13.75% · 重复高度 −79.78% · 相邻方块列 −90.49% |
| [群系采样](https://tatsukimeng.github.io/tickstride/bench/worldgen/components/biomes/) | 群系范围 −79.61% · 连续群系 −49.19% · 离散群系 −53.30% |
| [方块读写](https://tatsukimeng.github.io/tickstride/bench/worldgen/components/blocks/) | 生成区域写入 −24.98% · 生成区域读取 −41.22% · 跨区读取 −16.13% |
<!-- /site:components -->

<!-- site:bench -->
## 400 个新区块的生成耗时

Minecraft 1.20.1 · Forge 47.4.32 · Tickstride b5be468 · Apple M4 · 32 GiB

空服每轮按顺序生成 4 个区域，每区 100 个区块。加装前后各启动 3 次服务端，表中为每轮总耗时的平均值。

四处坐标沿用《落幕曲》的结构测试路线。纯 Forge 在这些位置生成的是自己的地形和建筑。

| 原有优化模组 | 加装前 | 加装 Tickstride 后 | 耗时变化 | 加装后更快 |
| --- | ---: | ---: | ---: | --- |
| [纯 Forge](https://tatsukimeng.github.io/tickstride/bench/worldgen/runs/forge-sites-b5be468/?row=forge) | 8.330 秒 | 8.145 秒 | −2.22% | 2 / 3 轮 |
| [ModernFix](https://tatsukimeng.github.io/tickstride/bench/worldgen/runs/forge-sites-b5be468/?row=modernfix) | 6.991 秒 | 6.944 秒 | −0.67% | 1 / 3 轮 |
| [ModernFix + FerriteCore](https://tatsukimeng.github.io/tickstride/bench/worldgen/runs/forge-sites-b5be468/?row=mf-fc) | 7.126 秒 | 6.923 秒 | −2.85% | 3 / 3 轮 |
| [ModernFix + FerriteCore + Noise Boost](https://tatsukimeng.github.io/tickstride/bench/worldgen/runs/forge-sites-b5be468/?row=mf-fc-noise) | 6.463 秒 | 6.261 秒 | −3.12% | 3 / 3 轮 |
| [ModernFix + FerriteCore + C2ME Forge](https://tatsukimeng.github.io/tickstride/bench/worldgen/runs/forge-sites-b5be468/?row=mf-fc-c2me) | 5.055 秒 | 4.592 秒 | −9.17% | 2 / 3 轮 |
| [ModernFix + FerriteCore + ChunkOpt](https://tatsukimeng.github.io/tickstride/bench/worldgen/runs/forge-sites-b5be468/?row=mf-fc-chunkopt) | 5.645 秒 | 5.656 秒 | +0.19% | 2 / 3 轮 |

[《落幕曲》1.6.8](https://tatsukimeng.github.io/tickstride/bench/worldgen/runs/closing-song-168-sites/?row=closing-song) · Forge 47.4.0 · 各 3 轮均值，其中 3 轮更快　原包 35.721 秒，加装 Tickstride 后 29.725 秒（−16.79%）。

[按模组查找](https://tatsukimeng.github.io/tickstride/bench/worldgen/) · [服务端安装说明](https://tatsukimeng.github.io/tickstride/docs/)
<!-- /site:bench -->

生成新区块还要填充地形、放置建筑和计算光照。[《落幕曲》的分区记录](scenarios/worldgen/queries-results.md#结构选址与放置)里，地下密室反复查询同一列地形，深渊裂谷的大部分时间则花在放置结构。换个种子或地点，各阶段的工作量会变。点击组合名可查各区耗时和每轮差值。

换整合包时，从[性能模组推荐与组合](docs/mod-guide.md)选择服务端和客户端配置。开发优化时，按[优化开发流程](docs/optimization.md)接手已有研究，从[模块索引](docs/research/modules/README.md)查目标版本的调用链。

## 独立服务端优化

Minecraft 1.20.1 Forge 的正式 JAR 放入服务端 `mods/`，重启生效。下面各项默认开启。单独关闭时把对应 JVM 参数放在启动参数文件里，移除参数并重启即可恢复。

<!-- site:config -->
| 组件 | 作用 | 关闭参数 |
| --- | --- | --- |
| [结构选址优化](https://tatsukimeng.github.io/tickstride/docs/1.20.1/forge/b5be468/config/worldgen/columns/) | 标准主世界复用相邻地形列和重复高度查询 | `-Dtickstride.worldgen.columns=false` |
| [群系采样](https://tatsukimeng.github.io/tickstride/docs/1.20.1/forge/b5be468/config/worldgen/biomes/) | 复用气候噪声与水平偏移，缩短方块位置的角点计算 | `-Dtickstride.worldgen.biomes=false` |
| [方块读写](https://tatsukimeng.github.io/tickstride/docs/1.20.1/forge/b5be468/config/worldgen/blocks/) | 加快区块节调色板读取、生成区域中心定位与高度图更新 | `-Dtickstride.worldgen.blocks=false` |
<!-- /site:config -->

## 在服务器上识别模组

在服务端控制台输入 `tickstride version`，或由权限等级至少为 2 的玩家执行 `/tickstride version`。命令返回 `Tickstride <构建版本>`，只读取模组信息。版本查询和统计工具本身不会改变区块生成或线程调度。

选择测试环境前请看[构建目标与兼容性](docs/compatibility.md)。反馈性能问题时，请附上运行环境、触发条件和实际表现。

## 参与开发

- [优化路线图](docs/roadmap.md) 查看候选模块、调查顺序和取舍依据。
- [贡献指南](CONTRIBUTING.md) 从首次构建到验证变更。
- [维护文档](docs/README.md) 按任务查找架构、调试与行为约定。
- [性能测试](scenarios/README.md) 选择与优化目标匹配的负载和指标。

## 许可证

Tickstride 采用 [MIT 许可证](LICENSE)。第三方组件保留各自的许可证。
