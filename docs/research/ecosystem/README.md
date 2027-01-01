# 性能模组生态与选题

[按模块研究](../modules/README.md)用于开发选型，[模组推荐清单](../../mod-guide.md)用于组装和复测整合包。本目录集中保存跨模块的第三方证据。

以 Minecraft 1.20.1 为样本，优先核对 Forge，用 Fabric 对照实现思路。这里记录哪些工作已有实现、哪些组合值得测试。实际支持范围见[兼容性记录](../../compatibility.md)。

| 想解决的问题 | 先读哪里 | 初步选择 |
| --- | --- | --- |
| 区块请求为什么慢，开了优化还剩什么？ | [服务端机制与《落幕曲》案例](server.md) | 先区分重复请求、排队和实际计算，避开已有整段替换 |
| 客户端看到的延迟来自哪里？ | [客户端、传输与双端协作](client.md) | 分开识别服务端发送、客户端应用、缓存、网格和显示 |
| 值不值得自己写？ | [路线图逐项取舍](../../roadmap.md#已有实现如何影响选题) | 已有方案作对照，按增量收益排序 |
| 有差异时能不能默认开？ | [行为与共存要求](../../engineering.md#游戏行为与模组共存) | 默认路径要求行为一致，轻微差异单独评估 |

## 如何读证据

**声明**引用作者说明或发布依赖，**静态**记录发布 JAR 的配置、签名和字节码，**运行**记录实例日志中实际触发的行为。源码链接固定到解释实现的提交。

## 冲突分到具体功能

| 组合 | 证据与影响 | Tickstride 的选择 |
| --- | --- | --- |
| Canary 与 Radium | [Radium 发布依赖](https://api.modrinth.com/v2/version/n947JjJH)标记 [Canary](https://api.modrinth.com/v2/project/qa2H4BS9) 不兼容。静态也发现二者覆盖同一方法 | 分两组验证，不强装。任一接管区块访问时，避开第二份方法替换 |
| ServerCore 与区块访问缓存 | 静态可见同一类中的不同方法。遍历可 Tick 区块和按需取区块的缓存目的不同 | 分别检查遍历顺序、命中与失效，不按类名关闭整组能力 |
| Noise Boost 与 Noisium | 静态可见生成入口可能提前返回，另一方修改内部写入点。存在绕过风险 | 在相同种子下检查实际命中次数、生成结果及耗时 |
| ModernFix 与 MemoryLeakFix | 《落幕曲》中温度缓存相关功能重叠 | 核对变换后代码和实际对象持有关系，再判断重复工作 |
| Embeddium 与 Rubidium、TexTrue's Embeddium Options | [该版元数据](https://api.modrinth.com/v2/version/UTbfe5d1)列出两项互斥。[Oculus](https://api.modrinth.com/v2/version/iQ1SwGc3)则要求 Embeddium | 区分互斥、依赖与可选联动。光影开关单列对照 |
| BandwidthOptimizer 与 Krypton Reno、NEB、NEB Legacy | [上游明确排除](https://github.com/duckgun13476/BandwidthOptimizer)同一压缩或传输链上的叠加 | 不组合这些处理器。名称相近的其他移植需单独核对 |

## 如何证明有增量价值

设 A 为固定目标和必要依赖，B 加第三方优化，C 只加 Tickstride，D 两者都加。保持第三方版本与配置不变。每次从对应的独立快照开始，固定输入、JVM、预热和测量窗口，多轮交替运行。

- **A 对 C、B 对 D** 分别检查行为和净收益。A 对 B 用于了解第三方已解决多少问题。若 B 自身改变行为，D 应保持 B 的语义。附属必须依赖上游时只做 B 对 D。移除模组会破坏存档时，在可独立复现的最小组合上拆分。
- **先确认路径生效。** 记录双方版本、配置、实际应用的 Mixin、目标方法和命中证据。D 能启动但某方从未执行，记录为绕过或退让。对互斥实现分别建立 B。
- **再判断是否值得维护。** 同时看玩家操作长尾、单位时间完成量、CPU、分配和积压。关服排空、保存重进也计入验证。若 C 有用而 D 没有增益，优先给已安装上游的组合让路。若 D 退化，缩到具体选项复测。
- **决定贡献位置。** 单个上游内部的通用缺陷优先提交最小复现与上游修复。只有跨模组协作才产生的收益优先用公开 API 做附属。没有合适接口时先评估向上游补接口。独立负载仍有明显空白才考虑自研。复用代码另查许可证和分发条件。

## 换版本时重新筛选

[Moonrise](https://modrinth.com/mod/moonrise-opt) 的服务端优化、[C2ME NeoForge](https://modrinth.com/mod/c2me-neoforge) 的区块并行、[Async](https://modrinth.com/mod/async) 的实体并行、[ScalableLux](https://modrinth.com/mod/scalablelux) 的光照和 [Voxy](https://modrinth.com/mod/voxy) 的远景属于其他目标的调查入口。本次按 1.20.1 筛选这些项目未取得对应文件。切换目标时重新核对发布依赖、方法描述符、线程归属、默认配置及实际执行路径，尤其留意游戏本身已吸收的优化。
