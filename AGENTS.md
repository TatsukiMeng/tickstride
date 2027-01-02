# 在 Tickstride 中工作

Tickstride 是 Minecraft 服务端性能优化项目。先确定改动影响谁、在哪个 MC 版本和 Loader 上发生。首次构建见[贡献指南](CONTRIBUTING.md)，其他任务按[改动类型](#按任务定位)查入口。

## 开发或继续一项优化

从[优化开发流程](docs/optimization.md)接手。先查[模块研究](docs/research/modules/README.md)、既有 Spec 和实测记录，找出下一次实验要解决的问题。开发前必须写清目标版本的[完整流程](docs/research/modules/README.md#开发前先还原流程)，建立分阶段基准，比较相关上游组件，再决定复用、附属、自研或局部替换。

开服前按 [Bench 选择与停止条件](scenarios/README.md)检查已有数据。做[世界生成](scenarios/worldgen/bench.md)时，优先离线分析和组件回放。**禁止因快照差异重跑世界生成。** [定点场景](scenarios/worldgen/queries.md#选区依据)每轮约两万处雪层、岩石和植被波动直接忽略。算法疑点用已有样本或最小输入定位。

默认优化保持目标组合的游戏行为。优化引入的轻微行为变化须有显著收益，作为独立选项默认关闭。选题先查[已有实现](docs/research/ecosystem/README.md)，按[行为与共存要求](docs/engineering.md#游戏行为与模组共存)验证增量价值。

## 禁止防御性免责声明和废话

文档、注释、提交说明和回复中，删掉不影响理解、决策或复现的句子。必要限制直接写触发条件和处理方式。

## 禁止非必要的防御性代码

**新增防护由提出者举证。无法说明它比已有保证多挡住了什么、收益为何值得成本，就不要写。** 这条规则从第一道检查开始，适用于模组、开发工具和构建流程。

- 写代码前指出可达的失败路径或明确契约，核对已有保证。仅在保证会失效的位置做最小处理。内部调用沿用仍然成立的结果。
- 禁止为“保险”重复计算 SHA-256、扫描目录、复制数据、加锁、轮询或重试。热路径按每 Tick、每实体或每任务的调用次数估算总成本。成本会影响取舍时先实测。
- 新增目录、依赖或防护前，按[工程规范](docs/engineering.md)核对归属和证据。把理由放在已有变更说明里，不增加审批或报告流程。

## 多版本与多加载器

规划和实现时都要区分共享规则、MC 版本差异和 Loader 接入。即使只实现一个目标，也先用[换版本与换 Loader 两种场景](docs/architecture.md#从第一个实现就隔离版本和-loader-差异)检查改动范围。优先用清晰的函数和依赖方向隔离变化，避免给热路径增加通用包装。

## Java 与 Rust

先按[选型规则](docs/engineering.md#java-与-rust-的取舍)确定数据所有者和每批工作量。设计热点时把游戏对象访问与可独立计算的部分分开。禁止在每实体、每方块或每个采样点上来回跨 JNI。引入 Rust 计算要给出等价 Java 对照、跨语言总成本与真实负载收益。验证工具可先探索成本。

## 按任务定位

| 改动 | 从哪里读 | 如何验证 |
| --- | --- | --- |
| 统计口径、纯 Java 算法 | [core](core/README.md) 与对应的 `src/test/java` | `./dev core`，覆盖边界输入和原有语义 |
| 命令、事件、线程、游戏对象 | [目标约定](targets/AGENTS.md) 和目标下的入口类 | 启动对应开发服，实际触发改动路径 |
| 加载、元数据、重映射、打包 | [Forge 构建](targets/1.20.1/forge/build.gradle) 与 [模组描述](targets/1.20.1/forge/src/main/resources/META-INF/mods.toml) | `./dev check` 后检查最终 JAR，加载问题还需用该 JAR 复现 |
| Rust、JNI、原生库 | [跨平台联调](native/README.md) | `./dev native check`，游戏接入还需 `./dev native gametest`，记录实测平台 |
| CLI、开发工具、热替换 | [dev](dev)、[reload.ts](tools/reload.ts)、[开发指南](docs/development.md) | 从根目录走实际命令，检查成功结果和失败退出码 |
| 优化实现与交付 | [优化开发流程](docs/optimization.md) | 核对候选命中、行为和整批收益，转入正式模组后用实际产物复测 |
| 优化选题与优先级 | [优化路线图](docs/roadmap.md) | 对照复现条件、收益上限与行为风险，区分调查顺序和实现范围 |
| 性能分析与模组对照 | [性能测试](scenarios/README.md)、[模组推荐清单](docs/mod-guide.md) | 按[组件增量](docs/research/modules/README.md#怎样测出一个组件的价值)选择对照组，记录实际生效的组合。用[指标说明](scenarios/analysis.md)解释差异 |
| 官网、配置参考、公开实测 | [官网 AGENTS](apps/site/AGENTS.md)与[数据导出](scenarios/export.md) | 用 `./dev site readme` 同步表格，运行 `SITE_BASE=/tickstride/ ./dev site check`，交互改动在静态预览中验证 |
| 文档、行为约定 | [文档索引](docs/README.md) | 核对来源、相关链接及受影响的命令示例 |

## 接手 Bench

1. 从[场景索引](scenarios/README.md)找到现成的测量与停止条件。日常开发用纯 Forge，大型整合包用于专项研究、适配和对照。只分析结果、改文档或同步站点时复用已有数据。
2. 做世界生成测试先看 `./dev benchmark suite worldgen --help`。用 `pair --plan` 或[多组合预览](scenarios/worldgen/matrix.md)确认成本。用 `status --paths` 或 `matrix status --paths` 查每对原始目录。按[指标说明](scenarios/analysis.md)分开读纯计时、阶段诊断和组件查询。
3. 可复用的采集、编排、解析和统计逻辑按[工具归属](scenarios/README.md#工具与临时文件)入库，补命令示例与测试。原始输入与运行产物留在 `.local/`。公开的指标要能从保留的记录复算。
4. 公开成绩使用同一正式构建和同条件的独立进程，常规至少三对，按两侧均值计算变化。按[复核与导出](scenarios/export.md)核对输入、行为与各轮数据，再同步官网。

## 判断依据

- 有可观察的行为变化时，按 [Lorelum Spec](docs/spec.md) 记录预期结果。契约不变的修复、重构和文档勘误直接处理。
- 需求和已确认的行为约定说明预期，代码、测试和运行记录说明实际。两者冲突时指出具体差异。
- 新增行为在负责该规则的模块补测试。跨模块或准备合入的代码运行 [CI](.github/workflows/check.yml) 同款 `./dev check`。分清独立测试、开发服、正式 JAR 和整合包实测分别覆盖了什么。
- 只在独立副本中操作测试世界。原始存档、整合包、反编译源码、采样和日志留在本地。共享复现材料前去掉玩家标识、地址和凭据。

## 提交与 PR

遵循[提交与 PR 标题规范](CONTRIBUTING.md#提交与-pr-标题)。按独立变更拆分提交，提交前核对暂存差异与标题范围一致。提交和 PR 标题均须带 scope。
