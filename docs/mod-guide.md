# 换整合包时怎么选性能模组

## 新包快速搭配

以下是 Minecraft 1.20.1 的试装组合，按[模组机制与发布依赖](research/ecosystem/README.md)选取。按安装端逐项添加，已有同类优化时保留原包配置。

| 场景 | 服务端 | 玩家客户端 | 下一项取舍 |
| --- | --- | --- | --- |
| Forge 多人探索，开服前能预生成 | FerriteCore + ModernFix + Chunky | Embeddium + ImmediatelyFast | 预生成之外仍慢，查生成阶段。已生成区域也慢，优先查读取和调度 |
| Forge 生物密集基地 | FerriteCore + ModernFix + Radium | Embeddium + Entity Culling | 对照服务端实体查询和玩家端帧时间。工业机器多时先排除库存轮询，再考虑双端 FastSuite |
| Fabric 多人分散探索 | FerriteCore + ModernFix + Lithium | Sodium + ImmediatelyFast | 玩家数上升后追踪成本明显再试 VMP。生成重且边界明确时用 Chunky |
| 原包已深度优化 | 先保持原包，只补缺失的诊断工具 | 沿用作者的渲染与光影组合 | 找到慢段后只替换或增补一个功能，避免混用同类移植 |

Forge 1.20.1 探索新区域时，建议保留 ModernFix 的地表补丁。[独立服实测](../scenarios/worldgen/surface/README.md)中，固定地表并行调度，保持其他补丁不变，开启 5.29.2 的 `optimize_surface_rules`，144 个目标区块可 Tick 的耗时降低 18.8%。

在[定点对照](../scenarios/worldgen/queries-results.md#五组优化模组的增量)中，**ModernFix + FerriteCore + C2ME Forge + Tickstride** 生成 400 个新区块的平均用时最短（4.818 秒）。其中 C2ME Forge 使用 0.2.0-forge.9.9.6。加装 Tickstride 后仅第一轮更快，另有一次预热发生区块读取超时。已有这套组合的服主可以先用副本跑自己的路线。纯 Forge、ModernFix、ModernFix + FerriteCore 这三组加装后三轮均缩短。已有 ChunkOpt 时先保留原组合，加入 Tickstride 后平均用时增加 10.10%。

原包带 Noise Boost 1.2.2 时可以保留。它在 [Forge 1.20.1 的独立服对照](../scenarios/worldgen/aquifer/README.md)中与 ModernFix 5.29.2、Tickstride 测试版的地表并行和含水层短路共同生效。已启用含水层短路时，加上 Noise Boost 后后台填充 P50 从 13.004 ms 降至 11.606 ms。

## 版本与安装顺序

| 安装位置与顺序 | Forge 1.20.1 | Fabric 1.20.1 | 选择理由 |
| --- | --- | --- | --- |
| 服主先装诊断工具 | [spark](https://modrinth.com/mod/spark/version/4FXHDE9F) | [spark](https://modrinth.com/mod/spark/version/XGW2fviP) | 留下原包慢段采样，后续对照也用相同采样设置 |
| 服务端优先试，客户端可独立使用 | [FerriteCore](https://modrinth.com/mod/ferrite-core/version/DG5Fn9Sz) + [ModernFix](https://modrinth.com/mod/modernfix/version/GFNpglP1) | [FerriteCore](https://modrinth.com/mod/ferrite-core/version/unerR5MN) + [ModernFix](https://modrinth.com/mod/modernfix/version/rPmgLeZC) | 先减少常驻结构，再评估综合补丁。分两次加入，比较回收后内存、启动和重进 |
| 服务端 Tick 压力大再加 | [Radium](https://modrinth.com/mod/radium/version/n947JjJH)，已有 [Canary](https://modrinth.com/mod/canary/version/lauzXB0n) 就保留原选项 | [Lithium](https://modrinth.com/mod/lithium/version/iEcXOkz4) | 覆盖查询、寻路和碰撞。Forge 两个移植互斥，实际生效项看配置 |
| 玩家端先试区块渲染 | [Embeddium](https://modrinth.com/mod/embeddium/version/UTbfe5d1) | [Sodium](https://modrinth.com/mod/sodium/version/OihdIimA) | 固定视距、镜头和光影状态比较帧时间。先检查下方渲染依赖 |
| 玩家端按场景补充 | [ImmediatelyFast](https://modrinth.com/mod/immediatelyfast/version/DUaCWd0j)、[Entity Culling](https://modrinth.com/mod/entityculling/version/cpYS7AdN) | [ImmediatelyFast](https://modrinth.com/mod/immediatelyfast/version/m9DLVqQ4)、[Entity Culling](https://modrinth.com/mod/entityculling/version/UwqQdksx) | HUD、文字或即时渲染重时试前者。隔墙机器和实体多时试后者，检查透明方块及特殊模型是否消失 |

**只有服务器管理权限**时，先用前三行。**只能改自己的客户端**时，从渲染行和本机内存入手。全服同时出现开箱、拾取和生物移动延迟时，把复现时间交给服主查 Tick。单机集成服与独立服的线程和资源竞争不同，需另测。

### 装之前排除冲突

- Forge 禁止同时装 Canary 和 Radium。该版 Embeddium 与 Rubidium、TexTrue's Embeddium Options 互斥。[Oculus 1.8.0](https://modrinth.com/mod/oculus/version/iQ1SwGc3) 依赖 Embeddium。原包已有光影链时先保持整组版本。
- Fabric 使用渲染 API 的内容模组可能需要 [Indium](https://modrinth.com/mod/indium/version/nQHYSjxO)。该发布依赖指向 [Sodium 0.5.11](https://modrinth.com/mod/sodium/version/ygf8cVZg)，更新说明允许较新的 0.5.x 回移版。优先沿用包内可解析的组合，启动后核对方块模型。Fabric 的 Entity Culling 和下表 Chunky 声明需要 [Fabric API](https://modrinth.com/mod/fabric-api/version/yrEIcolH)。
- 不用 Forge 文件替代 Fabric 文件。NeoForge 或其他 MC 版本先按[版本筛选](research/ecosystem/README.md#换版本时重新筛选)重选。依赖按目标文件和启动器解析，保留包作者锁定的兼容版本。

## 按症状把组合补齐

以下每行都建立在上面的起点上。只加解释得通的一项，验证后再试下一项。

| 现象与判据 | 推荐补充 | 什么时候停手 |
| --- | --- | --- |
| 新地图开服前知道活动范围，旧区块重访流畅 | 服务端用 Chunky（[Forge](https://modrinth.com/mod/chunky/version/4FTDk9wv) / [Fabric](https://modrinth.com/mod/chunky/version/NHWYq9at)）在空闲时预生成常用区域 | 消耗磁盘并提前固化地形。先定生成器、种子和范围。旧区块也慢就查[存储](research/modules/storage.md) |
| 玩家频繁越过已生成范围，采样集中在噪声填充和区块写入 | 服务端单试 Noisium（[Forge](https://modrinth.com/mod/noisium/version/gbYUKrDP) / [Fabric](https://modrinth.com/mod/noisium/version/erSJnRcq)） | 有 Noise Boost 或自定义生成器时先查[实际执行点](research/modules/worldgen/README.md)。地形、流体或边界变化就恢复快照 |
| 仅结构密集区域慢，Jigsaw 部件相交占主导 | 服务端试 Structure Layout Optimizer（[Forge](https://modrinth.com/mod/structure-layout-optimizer/version/h6AhmnSU) / [Fabric](https://modrinth.com/mod/structure-layout-optimizer/version/HFbfsv2C)），带 Resourceful Config（[Forge](https://modrinth.com/mod/resourceful-config/version/DERs8u7v) / [Fabric](https://modrinth.com/mod/resourceful-config/version/2gStMKhM)） | 同种子对比结构布局。若慢在特征放置，停止叠加结构优化 |
| Forge 工业包的机器持续做大量配方匹配 | 能统一更新双端才试 [FastSuite](https://modrinth.com/mod/fastsuite/version/nhk4VpGm) 和 [Placebo](https://modrinth.com/mod/placebo/version/6SkuAGoz) | 先核对冲突配方的选择、产物和模组回调。满箱空转优先查[物品接口](research/modules/blockentity.md) |
| Fabric 多人分散时追踪和发包成本上升 | 服务端隔离测试 [VMP](https://modrinth.com/mod/vmp-fabric/version/sV8lIBhJ)。若热点明确在编码和刷新，改为单试 [Krypton](https://modrinth.com/mod/krypton/version/jiDwS0W1) | 先分清[追踪、编码和收包](research/modules/network.md)。核对传送、重连及实体可见性 |
| 客户端帧时间平稳，服务器跑图时多个玩家一起卡 | 保持渲染组合不变，按[多人探索](../scenarios/exploration/README.md)比较冷加载和首次生成 | 慢在主线程等待时查[任务调度](research/modules/scheduling.md) |

## 哪些项目单独做实验

- **区块并行和光照替换**涉及存档、线程和其他模组回调。C2ME、C2MEF、ChunkOpt、QuantumChunks、Starlight 各自单开副本验证。核对[区块调度与写回](research/ecosystem/server.md)。
- **可能改变玩法的策略**包括动态模拟距离、实体降频、关闭 AI、经验球合并和替换红石传播。即使能提高 TPS，也不进入上述保真优先组合。需要服主和玩家接受具体差异。
- **改传输协议或缓存视距**前先确定带宽、延迟或远景需求。BandwidthOptimizer 要求双端，避开 Krypton Reno、NEB 和 NEB Legacy。Distant Horizons 和 Bobby 解决的显示需求不同，详见[双端调查](research/ecosystem/client.md)。

## 怎样确定这个包该保留哪些

1. 复制实例与世界，保存原模组清单、配置和存档起点。先复现最困扰玩家的一段操作，选一个主要指标。用相同视距、模拟距离、JVM 和玩家数比较。
2. 每次加一项及必要依赖，交替对照原组合，至少各跑三轮。服务端记录慢 Tick、目标操作延迟和完成量，客户端记录同路线帧时间与卡顿次数。生成测试每轮从未生成快照开始。
3. 检查进入世界、多人加入、跨维度、机器与物品、正常停服再进。收益落在波动内、另一项明显退化或出现行为差异时撤回该项。写入过世界的实验恢复整份快照。
4. 对最后组合逐项移除复测，保留仍有增量价值的项。记录包版本、Loader、两端文件版本、非默认配置、硬件、场景和每轮结果。换包时复用选型思路，重新验证组合。

**例子**　[《落幕曲》1.6.8](research/ecosystem/server.md#落幕曲168-的实际覆盖)已有 FerriteCore、ModernFix 和 Noise Boost。保留其原版本。若只有首次探索慢，先测同路线预生成前后，再按采样决定是否单试结构优化。
