# Tickstride 维护文档

第一次构建从[贡献指南](../CONTRIBUTING.md)开始。排查具体问题时，直接进入相关页面。

维护官网先读[站点 AGENTS](../apps/site/AGENTS.md)。页面行为和统计约定见[官网设计](specs/site/0001-project-site.md)。

| 要回答的问题 | 维护位置 | 核对依据 |
| --- | --- | --- |
| 服务器管理员能做什么？ | [项目说明](../README.md) | [命令注册与权限](../targets/1.20.1/forge/src/main/java/io/github/tatsukimeng/tickstride/forge/Tickstride.java) |
| 换整合包怎么搭配优化模组？ | [推荐清单](mod-guide.md) | 按 Loader、安装端、症状和互斥条件筛选 |
| 如何接手、验证并交付一项优化？ | [优化开发流程](optimization.md) | 上次停止的原因、剩余热点、实测依据和正式产物 |
| 怎样拆分生成耗时并判断替换价值？ | [世界生成流程](research/modules/worldgen/README.md) | [阶段 Bench](../scenarios/worldgen/README.md) 与[组件兼容性](research/modules/worldgen/compatibility.md) |
| 如何为一个模块选择方案？ | [模块研究](research/modules/README.md) | 真实调用点、分组实验和排除条件 |
| 先调查哪个性能问题？ | [优化路线图](roadmap.md) | 模块边界、优先级与改序条件 |
| 哪些优化可以默认开启？ | [游戏行为与模组共存](engineering.md#游戏行为与模组共存) | 等价性、可选项边界与回退 |
| 其他模组解决了什么，如何避免冲突？ | [性能模组生态](research/ecosystem/README.md) | 发布文件、源码、实例配置与组合对照 |
| 什么时候值得加检查、目录或依赖？ | [工程规范](engineering.md) | 真实调用路径、缺失的保证和执行成本 |
| 某项改动应该放在哪里？ | [架构与依赖](architecture.md) | [核心构建](../core/build.gradle)和[目标构建](../targets/1.20.1/forge/build.gradle) |
| 如何运行、调试或热替换？ | [开发指南](development.md) | [CLI](../dev) 和 [热替换工具](../tools/reload.ts) |
| 哪些计算值得交给 Rust？ | [选型规则](engineering.md#java-与-rust-的取舍) | [跨平台联调与成本实验](../native/README.md) |
| 如何按编号查找行为约定？ | [Spec 索引](specs/README.md) | [归档和编号](spec.md#归档和编号) |
| 什么算一个已确认的行为变化？ | [Lorelum Spec](spec.md) | 具体需求、对应测试和运行结果 |
| 构建目标和联机实测有什么区别？ | [兼容性](compatibility.md) | [加载声明](../targets/1.20.1/forge/src/main/resources/META-INF/mods.toml)和同一产物的实测记录 |
| 哪次 Bench 值得跑，何时停止？ | [Bench 选择与停止条件](../scenarios/README.md) | 已有证据、可重复的负载和逐轮收益 |
| 多组合对照与恢复 | [清单与执行](../scenarios/worldgen/matrix.md) | 启动预算、冻结输入、完整配对和导出清单 |
| 查看指标与定位热点 | [实测分析](../scenarios/analysis.md) | 工作量、调用栈、阶段时间和行为核对 |
| 公开实测与更新官网 | [复核与导出](../scenarios/export.md) | 逐轮数据、README、研究记录与下载表 |
| 如何解释服务端 Tick 事件？ | [Forge 采样研究](research/forge-1.20.1-tick.md) | 指定版本的事件调用点和测量边界 |

## 更新文档时

每条操作流程只在所属页面写一次，其他页面链接过去。变更命令、运行条件或默认值时，更新相应页面和示例。增加独立主题时，在上表补一个读者会提出的问题。

长期说明写适用条件与稳定行为。待验证的假设放在 `research/`，写清版本、符号和反例。一次测试的结果写在验证记录或 PR 中，注明环境和样本。按[写作要求](../AGENTS.md#禁止防御性免责声明和废话)删去重复说明。
