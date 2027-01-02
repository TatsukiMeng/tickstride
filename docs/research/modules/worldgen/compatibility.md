# 世界生成组件兼容性与选型

Forge 1.20.1 的组件对照计划。版本与注入点见[服务端调查](../../ecosystem/server.md)，基线采样见[生成事件验证](../../../../scenarios/worldgen/probe.md)。

| 阶段与组件 | 版本和证据 | 对照与决策条件 |
| --- | --- | --- |
| STRUCTURE_STARTS 的 Jigsaw 布局 | Structure Layout Optimizer 1.0.12，作者说明用空间索引缩小相交检查范围 | 在相同结构坐标单试，分离布局与 FEATURES 放置。若收益集中在布局且结果一致，优先复用。只有自定义结构绕过优化才调查附属 |
| BIOMES、NOISE 的气候与噪声 | 《落幕曲》1.6.8 的 Noise Boost 1.2.2 有加载记录，静态覆盖 PerlinNoise 并介入填充 | 保留原包作基线。比较采样、实际填充与释放等待。若等待主导，排除替换噪声函数 |
| NOISE 的区块节写入 | Noisium 2.3.0 重定向内部写入。Noise Boost 可在外层提前返回，存在间接绕过风险，组合未测 | 分别测二者及组合，核对两处实际命中、计数、高度图和流体。若内部写入未执行，记为绕过。两者均生效且对各自单项有增量才能称叠加收益 |
| 生成队列、保存和状态转换 | C2MEF 0.2.0+alpha.12、ChunkOpt 1.2 各有相关模块，静态范围重叠 | 各建独立对照。确认原状态事件是否保留，缺失时用同义边界计量 |
| INITIALIZE_LIGHT 与 LIGHT | Starlight 1.1.2 改变传播和序列化路径 | 单独验证生成、边界传播及重启后读回。若只有排队变短，不宣称传播算法更快 |
| 预生成负载 | Chunky 1.3.146 的发布 API 有进度和完成事件 | 可作为附属观测入口。只比较同一种任务的吞吐，另测对在线玩家的影响 |

## 正式包的公共查询

[Forge 47.4.32 组件对照](../../../../scenarios/worldgen/queries.md#与上游组合)按第三方模组分别开关 Tickstride 三项优化。

[正式包定点实测](../../../../scenarios/worldgen/queries-results.md)覆盖纯 Forge、[五组优化模组](../../../../scenarios/worldgen/queries-results.md#五组优化模组的增量)和《落幕曲》1.6.8。七组均通过生成与保存核对，纯 Forge 和《落幕曲》另做了存档重进。下表的整批时间来自 ModernFix 5.29.2、FerriteCore 6.0.1 与各行模组的组合，比较加入 Tickstride 前后 400 个区块达到 FULL 的三轮平均总耗时。

| 组合 | 谁处理什么 | 使用建议 |
| --- | --- | --- |
| Noise Boost 1.2.2 | 保留 FastBiomeGen、PerlinNoise 和上游整块填充。Tickstride 复用采样器中的数值、结构选址结果和角点 | 密集选址与群系范围查询有收益。整批从 6.596 秒降至 6.411 秒，三轮中两轮更快 |
| C2ME Forge 0.2.0-forge.9.9.6 | CellProof 保留整块填充入口。Tickstride 在单列读取时向它提供只求八个点的密度函数，计算沿用上游编译产物 | 保留默认密度编译和 CellProof。从 5.431 秒降至 4.818 秒。第一轮快 35.31%，另两轮分别慢 5.15%、7.90%。另有一次预热遇到 C2ME Storage 读取超时 |
| ChunkOpt 1.2 + Architectury 9.2.14 | ChunkOpt 负责调度，Tickstride 保留三项查询优化 | 从 4.960 秒增至 5.461 秒，三轮中两轮更慢 |

C2ME Forge 源码 `5f82508` 中的 height_cache、preliminary_surface 和 block_access 没有进入本次测试的发布包。下文的 C2MEF 是另一套移植。

## 含水层实测

[六组对照](../../../../scenarios/worldgen/aquifer/README.md)中，Tickstride 在材料列表里跳过确定为空气的位置。纯 Forge、ModernFix 5.29.2 加地表并行、再加 Noise Boost 1.2.2 三种组合的地表和雕刻快照均与纯 Forge 一致。

Noise Boost 接管区块填充后仍经过材料列表。保留它的候选距离缓存，Tickstride 只减少进入该缓存的查询。两者叠加时，目标区可 Tick 中位耗时为 4.025 s，分别仅用 Noise Boost 或仅用高空短路时为 4.358 s、4.164 s。三组都启用 ModernFix 和地表并行。

## 调度组件实测

[纯 Forge 配对](../../../../scenarios/worldgen/bench-results.md)中，测试 JAR 的地表并行与噪声组合将四批 FULL 中位耗时从 8.541 s 降至 5.340 s。保留地表并行，噪声组合带来的降幅为 19.37%。在[《落幕曲》1.6.8](../../../../scenarios/worldgen/features/README.md#跨区营地与战利品)中，Noise Boost 1.2.2 与高空截断同时生效，保留原装饰调度。原始地形至雕刻一致，装饰后的矿物数量和营地箱位置存在变化。

[独立服对照](../../../../scenarios/worldgen/scheduler/results.md)使用同一测试探针，逐组验证启动、生成、内容快照和正常保存。ModernFix 的组合实验另测地表并行和规则短路。

| 组件 | 观测 | 集成选择 |
| --- | --- | --- |
| [ModernFix 5.29.2 与地表并行](../../../../scenarios/worldgen/surface/README.md) | 默认配置保留地表规则与对象分配补丁。地表并行使目标可 Tick 中位耗时从 4.755 s 降至 4.227 s，地表快照一致 | 保留上游两项补丁。Tickstride 只改派发，按高度短路的 layers 留作对照 |
| C2MEF 0.2.0+alpha.12 | 默认组和显式开启并行生成组均完成。并行开关改变了阶段执行方式 | 已开启 threading-worldgen 时保留其调度，避免重复派发 SURFACE |
| ChunkOpt 1.2 + Architectury 9.2.14 | 能完成全部批次，改写地表等阶段的派发 | 原实现已处理 SURFACE，后续先核对变换后调用点 |
| Noisium 2.3.0 | 完成 NOISE，保留回调探针。三轮群系快照各有 4 个区块差异 | 先复核群系数据，再测写入和调度是否互补 |
| [ModernFix 与雕刻派发](../../../../scenarios/worldgen/carvers/README.md) | split、pipeline 的地表和雕刻快照都与 Forge 一致。pipeline 将雕刻排队 P95 降低 69% | 整批收益落在基线波动范围内，保留原雕刻队列 |
| Tickstride surface、direct、both | 分别比较释放回调与地表并行。最终方块存在差异 | 仅随测试 JAR 提供，正式 JAR 维持原行为 |

## 若要替换其中一个组件

以 NOISE 内部写入为例。先证明原实现生效，再对照仅关闭这一项、仅用替代实现、保留上游其他能力并启用替代实现。要核对上游是否真的提供单项开关或变换前的协作接口。

如果只能关闭整套生成优化，单项收益无法与其他变化分离。优先与上游协作提供开关，或让 Tickstride 对应项退让。若替换可行，记录实际关闭手段、所有者、重启要求、行为验证和恢复原实现的步骤。按[组件级兼容记录](../README.md#怎样记录兼容性)分别记录每个版本与配置的结果。
