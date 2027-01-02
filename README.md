# Tickstride

Tickstride 是一个 Minecraft 服务端性能优化项目，面向多个 Minecraft 版本和模组加载器。

<!-- site:bench -->
## 400 个新区块的生成耗时

Minecraft 1.20.1 · Forge 47.4.32 · Apple M4 · 32 GiB

每组在加装 Tickstride 前后各测 1 次。4 个区域各生成 100 个区块，表中为总耗时。

| 原有优化模组 | 加装前 | 加装 Tickstride 后 | 耗时变化 |
| --- | ---: | ---: | ---: |
| [纯 Forge](scenarios/worldgen/queries-results.md) | 9.063 秒 | 8.110 秒 | −10.51% |
| [ModernFix](scenarios/worldgen/queries-results.md) | 7.111 秒 | 7.060 秒 | −0.71% |
| [ModernFix + FerriteCore](scenarios/worldgen/queries-results.md) | 7.801 秒 | 7.097 秒 | −9.02% |
| [ModernFix + FerriteCore + Noise Boost](scenarios/worldgen/queries-results.md) | 6.662 秒 | 6.765 秒 | +1.53% |
| [ModernFix + FerriteCore + C2ME Forge](scenarios/worldgen/queries-results.md) | 6.955 秒 | 4.499 秒 | −35.31% |
| [ModernFix + FerriteCore + ChunkOpt](scenarios/worldgen/queries-results.md) | 5.006 秒 | 4.938 秒 | −1.34% |

[《落幕曲》1.6.8](scenarios/worldgen/queries-results.md) · Forge 47.4.0　原包 32.023 秒，加装 Tickstride 后 26.964 秒（−15.80%）。

[按模组查找](scenarios/worldgen/queries-results.md) · [服务端安装说明](#独立服务端优化)
<!-- /site:bench -->

在仓库根目录执行 `bun install --frozen-lockfile` 和 `./dev site dev`，可在[本地官网](apps/site/README.md)查看分区耗时、阶段对比、组件测试和配置参考。

换整合包时，从[性能模组推荐与组合](docs/mod-guide.md)选择服务端和客户端配置。开发优化时，按[优化开发流程](docs/optimization.md)接手已有研究，从[模块索引](docs/research/modules/README.md)查目标版本的调用链。

## 独立服务端优化

Minecraft 1.20.1 Forge 的正式 JAR 放入服务端 `mods/`，重启生效。下面各项默认开启。单独关闭时把对应 JVM 参数放在启动参数文件里，移除参数并重启即可恢复。

<!-- site:config -->
| 组件 | 作用 | 关闭参数 |
| --- | --- | --- |
| [结构选址优化](docs/research/modules/worldgen/noise/structures.md#独立服的单列路径) | 标准主世界复用相邻地形列和重复高度查询 | `-Dtickstride.worldgen.columns=false` |
| [群系采样](docs/research/modules/worldgen/biomes/README.md) | 复用气候噪声与水平偏移，缩短方块位置的角点计算 | `-Dtickstride.worldgen.biomes=false` |
| [方块读写](docs/research/modules/worldgen/blocks/README.md) | 加快区块节调色板读取、生成区域中心定位与高度图更新 | `-Dtickstride.worldgen.blocks=false` |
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
