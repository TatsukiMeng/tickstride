# 服务端优化覆盖范围

以下选取 Minecraft 1.20.1 的发布样本，未标 Fabric 的条目按 Forge 调查。证据层次和组合验证见[生态索引](README.md)。

## 区块访问与任务调度

**先找谁在等什么。** 取区块、推进生成任务、遍历活跃区块、向玩家发送数据是不同工作。某个方法占据大量调用栈时间，也可能只是在等待别处完成。

| 样本 | 机制与依据 | 还值得查什么 |
| --- | --- | --- |
| [Canary 0.3.3](https://modrinth.com/mod/canary/version/lauzXB0n)、[Radium 0.12.4](https://modrinth.com/mod/radium/version/n947JjJH) | 两个 JAR 的区块访问 Mixin 均用 `@Overwrite` 替换 `ServerChunkCache.getChunk(int,int,ChunkStatus,boolean)`，映射名 `m_7587_`。[Radium 源码](https://github.com/Reforged-Hub/radium-upstream/blob/26c9d8e4f8421afa87c5e57180e5a431af57f3ee/src/main/java/me/jellysquid/mods/lithium/mixin/world/chunk_access/ServerChunkManagerMixin.java)用紧凑键与数组查找，仍有 Ticket、跨线程提交和等待 | 查调用方是否反复请求同一状态，区分命中成本、状态升级、等待和等待期间执行的任务 |
| [ServerCore 1.5.2](https://modrinth.com/mod/servercore/version/rx1c7m6q) | [源码](https://github.com/Wesley1808/ServerCore/blob/d1d0a02d39d0739441419e3a20f46fbc88d98ec5/common/src/main/java/me/wesley1808/servercore/mixin/optimizations/ticking/chunk/cache/ServerChunkCacheMixin.java)复用可 Tick 区块列表，涉及 `tickChunks` 与保存。另有动态距离和实体激活策略 | 把列表复用与缩减模拟范围分开测。与其他遍历优化共存时核对增删、顺序和保存 |
| [C2ME Fabric](https://modrinth.com/mod/c2me-fabric/version/fyt7FtgA)、[C2MEF](https://modrinth.com/mod/c2mef/version/h9trYS7V) | Fabric 分区块访问、调度、生成、I/O、序列化等子模块。[调度源码](https://github.com/RelativityMC/C2ME-fabric/blob/9519f81d7fb9a9f8ff92db8424aebb358bb159ab/c2me-opts-scheduling/src/main/java/com/ishland/c2me/opts/scheduling/mixin/mid_tick_chunk_tasks/MixinServerChunkManager.java)在区块 Tick 期间穿插任务。Forge 非官方移植另有内嵌模块 | 分别核对实际任务执行点。避免同时调度同一队列或重复接管写回，检查跨维度饥饿与回调线程 |
| [ChunkOpt](https://modrinth.com/mod/chunkopt/version/2tCB48gZ)、[QuantumChunks](https://modrinth.com/mod/quantumchunks/version/nJkRiVIy) | 前者 Mixin 清单涉及方向调度、区域任务、异步保存、噪声和发送。后者作者描述按 32×32 区块分区，区内串行、区间并行 | 前者需逐项确认是否应用。后者优先查跨区依赖和边界写入，区域不同不能单独证明线程安全 |
| [VMP Fabric](https://modrinth.com/mod/vmp-fabric/version/sV8lIBhJ) | 静态可见玩家追踪、Ticket 传播、发送、登录与传送加载，以及对 C2ME 无 Tick 视距和 Krypton 的适配 | 在多人分散和集中两种负载下分离追踪集合维护与发送排队。已有适配不代表可与任意版本叠加 |

## 世界生成与存储

| 样本 | 机制与依据 | 选择 |
| --- | --- | --- |
| [Noisium 2.3.0](https://modrinth.com/mod/noisium/version/gbYUKrDP) | [生成器源码](https://github.com/Steveplays28/noisium/blob/c640041c8c932b36753c0ccf43902ac8b0bd252d/common/src/main/java/io/github/steveplays28/noisium/mixin/NoiseChunkGeneratorMixin.java)重定向区块节写入，直接改调色板并维护计数。[兼容代码](https://github.com/Steveplays28/noisium/blob/c640041c8c932b36753c0ccf43902ac8b0bd252d/common/src/main/java/io/github/steveplays28/noisium/compat/lithium/NoisiumLithiumCompat.java)识别 Lithium 系移植 | 核对计数、流体、回调和跨区结果。不要再拦截同一写入 |
| [Structure Layout Optimizer](https://modrinth.com/mod/structure-layout-optimizer/version/h6AhmnSU) | 作者说明用 BoxOctree 缩小 Jigsaw 结构部件相交检查范围 | 先对照结构密集区域的布局、随机序列和耗时，再查模组自定义放置 |
| [Async Locator](https://modrinth.com/mod/async-locator/version/Eip0qUwF) | 将定位结构等查询移到异步路径，涉及定位命令和地图 | 区分定位查询和实际生成。验证返回时机、取消和世界卸载 |
| [Starlight](https://modrinth.com/mod/starlight-forge/version/cNa0vkNj) | 替换光照引擎，静态还涉及区块序列化 | 分别测传播与存取。涉及异步保存时核对光照完成时机、跨区边界和重载结果 |
| [Chunky 1.3.146](https://modrinth.com/mod/chunky/version/4FTDk9wv) | [公开 API](https://github.com/pop4959/Chunky/blob/91637c389a84057752bd74c29731c5975ec74d6a/common/src/main/java/org/popcraft/chunky/api/ChunkyAPI.java)与发布接口提供任务状态、进度、完成回调和控制方法 | 优先复用预生成器。可用进度事件标记实验窗口，对照在线交互与后台吞吐。只观测既有任务，不擅自暂停管理员的任务。批量预生成无法替代真人移动 |

## 基地、自动化与内存

- **实体、感知、碰撞与寻路。** [Lithium 0.11.4 Fabric](https://modrinth.com/mod/lithium/version/iEcXOkz4) 及 Forge 移植覆盖碰撞、寻路、兴趣点和漏斗等路径。Radium 的默认配置文件中 `ai.pathing`、`ai.poi`、`entity.collisions` 开启，`block.hopper`、`world.block_entity_ticking.sleeping` 关闭。还要检查父级、插件和用户覆盖。优先找模组自定义实体绕开这些优化的调用点。
- **行为变化。** [AI Improvements](https://modrinth.com/mod/ai-improvements/version/eJihmpNQ) 提供关闭部分行为的配置。[Clumps](https://modrinth.com/mod/clumps/version/nAHGB5ls) 合并经验球，需观察拾取和经验修补。[Alternate Current](https://modrinth.com/mod/alternate-current/version/kC6SY4Zp) 重写红石粉传播并[改变更新顺序](https://github.com/SpaceWalkerRS/alternate-current)。用相同机器、时序电路和生物交互检查过程差异。不能预设这些差异都很轻微。
- **配方与机器。** [FastSuite 5.1.2](https://modrinth.com/mod/fastsuite/version/nhk4VpGm) 所在代对大量配方并行匹配。机器空转时分开统计配方匹配、能力查询和库存变化。检查多个配方同时匹配时的选择及第三方回调线程。
- **内存与采样。** [FerriteCore](https://modrinth.com/mod/ferrite-core/version/DG5Fn9Sz) 侧重方块状态表示的共享与压缩。[ModernFix](https://modrinth.com/mod/modernfix/version/5m06ltZw) 还涉及启动、分配及区块修复。[MemoryLeakFix](https://modrinth.com/mod/memoryleakfix/version/3w0IxNtk) 针对特定引用保留问题。用 [spark](https://modrinth.com/mod/spark/version/4FXHDE9F) 采样定位热点，结合分配和回收后存活量判断原因。优先复用分析工具。

## 《落幕曲》1.6.8 的实际覆盖

[整合包来源](https://bbsmc.net/modpack/luomuqu)。Forge 47.4.0 独立服务端副本的加载日志、配置和 JAR 提供以下线索。共同加载仅覆盖启动路径。

| 样本 | 核对结果 | 对实验的影响 |
| --- | --- | --- |
| Noise Boost 1.2.2 | `noise_boost.mixins.json` 涉及噪声、含水层、气候、群系和高度图。`PerlinNoiseMixin` 覆盖 `m_75417_`。`NoiseBasedChunkGeneratorMixin` 在 `m_224324_` 入口可提前返回 | 保留原包优化做基线。Noisium 的重定向在 `m_224284_` 内，须追踪是否实际到达。不能直接把噪声替换为另一套 Java 或 Rust 实现 |
| ModernFix 5.21.0 | 配置无用户覆盖。默认启用区块死锁修复、区块 Tick 分配优化和移除群系温度缓存，关闭 `perf.worldgen_allocation` | 按该版本逐项核对，不套用其他发布默认值 |
| FerriteCore 6.0.1 与 MemoryLeakFix 1.1.5 | 前者配置启用邻居查询、属性映射替换和方块状态缓存去重。后者日志只列出 `biomeTemperatureLeak` | 区分常驻结构与引用泄漏。先确认 ModernFix 处理后温度缓存路径是否仍存在 |
| Clumps 12.0.0.4 与 [Packet Fixer 3.3.0](https://modrinth.com/mod/packet-fixer/version/Jt7R7s5s) | 日志记录加载。后者配置涉及大小限制和超时 | 保留原包拾取规则及连接配置。放宽限制不能作为降低编码成本的证据 |
