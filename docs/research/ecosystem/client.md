# 客户端、传输与双端协作

服务端完成区块后，玩家仍可能等待编码、传输、客户端应用、网格构建或绘制。未来联动最有价值的第一步是判断等待发生在哪一段。以下为 Minecraft 1.20.1 的发布样本，按[生态索引](README.md)区分声明、静态证据与验证建议。

## 客户端渲染

| 组合 | 覆盖的工作 | 对测量与共存的影响 |
| --- | --- | --- |
| Forge [Embeddium 0.3.31](https://modrinth.com/mod/embeddium/version/UTbfe5d1)、[Rubidium](https://modrinth.com/mod/rubidium/version/VKligEsm)、[Oculus 1.8.0](https://modrinth.com/mod/oculus/version/iQ1SwGc3) | 前两者替换区块渲染路径，二选一。该版 Oculus 依赖 Embeddium 提供光影组合 | 发布接口有 `ChunkDataBuiltEvent.BUS` 和 `getDataBuilder`。可评估网格构建观测，先验证事件能否关联目标区块及重复构建。它不证明已上传 GPU 或显示 |
| Fabric [Sodium](https://modrinth.com/mod/sodium/version/OihdIimA)、[Iris](https://modrinth.com/mod/iris/version/s5eFLITc)、[Nvidium](https://modrinth.com/mod/nvidium/version/J2fuM58R) | Sodium 改造渲染，Iris 提供光影，Nvidium 用 NVIDIA 专属扩展替换 Sodium 后端。作者说明开启 Iris 光影时 Nvidium 自禁 | 记录显卡、实际后端与光影状态。不能用安装列表推断执行路径，也不能从 Mac 推断 NVIDIA 表现 |
| Forge [ImmediatelyFast](https://modrinth.com/mod/immediatelyfast/version/DUaCWd0j)、[Entity Culling](https://modrinth.com/mod/entityculling/version/cpYS7AdN)，Fabric [More Culling](https://modrinth.com/mod/moreculling/version/MI90wAbW) | 分别涉及即时渲染批处理和缓冲上传、实体与方块实体遮挡剔除、更多几何面剔除 | 对照同一相机朝向和遮挡条件。屏幕外实体仍可能与世界交互，禁止据此省略服务端模拟 |
| Forge [Dynamic FPS](https://modrinth.com/mod/dynamic-fps/version/EjdIWWqG) | 根据窗口状态限制后台渲染 | 同机多开时记录焦点和帧率限制，避免误判后台客户端响应 |

## 数据来自哪里

- **远景。** [Distant Horizons](https://modrinth.com/mod/distanthorizons/version/RGAfD4UQ) 可以用较低细节层级（LOD）显示远方地形。双端协作时把远景生成、传输和显示与普通区块分开。看到轮廓不表示完整区块可交互。
- **缓存。** Fabric [Bobby](https://modrinth.com/mod/bobby/version/Uh3M3z1g) 重用客户端保存的区块，[Bobby Share](https://modrinth.com/mod/bobby-share/version/GzAHxGPp) 通过服务端协作填充缓存。Forge [Afar](https://modrinth.com/mod/afar/version/aKTrQcMd) 的作者说明在连接层以本地 SQLite 缓存补充区块包。区分真实收包、缓存回放和服务端刷新。切换维度、重连和旧地形更新是关键反例。
- **权限。** 服务端决定可以发送哪些数据。客户端的视距、缓存声明和绘制结果不能扩大追踪范围，不能绕过隐藏数据处理，也不能作为暂停模拟的依据。

## 网络链路

| 样本 | 机制 | 集成取舍 |
| --- | --- | --- |
| Fabric [Krypton](https://modrinth.com/mod/krypton/version/jiDwS0W1)、Forge [Krypton Reno](https://modrinth.com/mod/krypton-fnp/version/sEH8i7QQ) | Fabric 发布清单覆盖 Netty 刷新合并、压缩、加密与实体追踪。移植版需单独核对管线 | 查看实际处理器顺序及刷新等待，区分 CPU 和队列延迟。避免叠加第二套压缩或刷新策略 |
| Fabric [Raknetify](https://modrinth.com/mod/raknetify/version/4kUkTS6R) | 通过 RakNet 多通道分流不同优先级数据 | 区分直连与代理，单独验证弱网、重连和消息顺序。不能把某一传输层的写入完成当作对端收到 |
| Forge [BandwidthOptimizer](https://modrinth.com/mod/bandwidthoptimizer/version/38DXHtsD) | 双端安装，减少登录、区块移动等过程中的重复流量 | 先看线上字节数、编解码 CPU、状态占用与交互长尾。遵守[上游互斥组合](README.md#冲突分到具体功能)，不另造同类协议 |

## 哪些证据值得引入客户端

1. **先确认服务端解释不了的等待。** 固定路线与客户端配置，分别记录数据就绪和发送耗时。若瓶颈在构造区块，先解决服务端问题。
2. **先利用两端各自的观测。** 对同一维度、坐标和同一次请求，客户端区分收包、应用、网格构建与首帧。没有可靠关联时只报告各阶段分布。不同机器的单调时钟不能直接相减。结论止于最后一个实测事件。
3. **有缺口才设计可选联动。** 优先使用上游事件，评估额外流量、采样开销和关停方式。客户端缺席、能力不匹配或同服混用时，保留基础连接与服务端行为。只有确认具体阶段、可改善的成本和可验证的行为边界后，再为单项联动写 Spec。
