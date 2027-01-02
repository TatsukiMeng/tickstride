# 架构与依赖

Tickstride 在构建时选择 Minecraft 版本和 Loader。每个目标产出一个包含共享核心的模组 JAR，Bun 只参与开发工具的执行。

[原生计算](../native/README.md)独立于 core 和游戏目标。操作系统与 CPU 架构决定动态库，MC 版本与 Loader 决定游戏接入。两者按批量数据契约连接。Forge 的 gameTest 源码集编译 Java 绑定，主源码集不依赖动态库。

## 规则由谁负责

| 位置 | 负责 | 例子 |
| --- | --- | --- |
| [core](../core/README.md) | 不依赖游戏的计算语义 | 怎样从一组耗时计算 P99，空样本如何表示 |
| [targets](../targets/AGENTS.md) | Loader 事件、游戏状态、线程和资源生命周期 | 哪次事件提供一个有效样本，停服时何时释放状态 |
| [dev](../dev) 与 [tools](../tools/) | 开发机上的进程、编译和调试 | 选择目标 Wrapper，向运行中的 JVM 提交新字节码 |
| [scenarios](../scenarios/README.md) | 可重复的工作负载和对照条件 | 如何控制变量并复现性能差异 |

## 沿版本查询追踪一次构建与运行

[Forge 构建](../targets/1.20.1/forge/build.gradle)用同一项目版本写入 JAR 的 Implementation-Version 和 [mods.toml](../targets/1.20.1/forge/src/main/resources/META-INF/mods.toml) 的版本占位符。Forge 加载元数据后，[Tickstride](../targets/1.20.1/forge/src/main/java/io/github/tatsukimeng/tickstride/forge/Tickstride.java) 在命令注册事件中安装权限检查和查询回调。回调从 ModList 读取版本，返回给命令来源。

因此修改命令文案可以只换方法体。若版本值本身错误，应先检查生成资源和实际加载的 JAR，随后重启验证。核心统计库不参与这条路径。

## 从第一个实现就隔离版本和 Loader 差异

设计功能时先问两个问题：同一 MC 版本换成 Fabric，哪些代码要改？保留 Forge 但换一个 MC 版本，哪些假设需要重新验证？按答案确定职责。只有一个目标时也要让这些部分能单独替换。

| 变化来源 | 代码归属 | 需要保持的边界 |
| --- | --- | --- |
| 算法或统计口径 | `core/` | 只接收计算所需的值，不依赖游戏对象、Loader、映射名或版本判断 |
| 游戏实现 | 目标内按领域组织的游戏代码 | 负责读取和写入游戏状态、线程归属、方法签名和生命周期。将这些细节与 Loader 注册分开 |
| Loader | 目标入口、构建脚本与资源 | 负责注册回调、读取模组元数据、装配依赖和打包。启动时选择实现，避免在每个实体或每个 Tick 上分派版本 |
| 工具链 | 目标构建配置和对应启动逻辑 | 由目标提供 Java 版本、映射、类输出与产物位置。通用工具消费同一目标选择结果，不从 Java 包名猜测构建布局 |

例如计算 Tick 耗时分位数，事件适配代码决定何时开始和结束、样本属于哪个服务器。只有有效时长才交给 [Percentiles](../core/src/main/java/io/github/tatsukimeng/tickstride/metrics/Percentiles.java)。两个 Loader 的回调若覆盖不同时间区间，分别标明测量范围，不能直接合并比较。传递耗时只需一个数值，不必为每次调用包装游戏对象、分配快照或增加一层接口。

### 增加目标时如何复用

- **同版本换 Loader**。例如增加 `targets/1.20.1/fabric/`，为它提供独立的入口、构建和元数据。游戏逻辑若在两侧有相同的映射、访问权限和执行语义，可移到 `targets/1.20.1/common/`，由两端共同编译并删除旧副本。若只共享计算规则，直接复用 core。
- **同 Loader 换 MC 版本**。重新核对目标方法、线程、状态变化和保存时机。差异留在对应目标，不在共享算法里累积版本分支。每个目标独立选择 JDK、Wrapper 和插件，升级 core 的 Java 基线前验证受影响目标。
- **能力不一致**。某个目标缺少等价的接入点时，明确该目标支持的能力。不要用空实现伪装成功，也不要为了统一接口改变游戏行为。

每个目标独立构建和验证最终 JAR。共享逻辑的测试覆盖相同输入下的规则，各目标的运行验证覆盖接入点与实际行为。兼容范围按[实测组合](compatibility.md)记录。

## 开发和验证工具

[开发服控制](../tools/server.ts)通过 Wrapper 启动纯 Forge 开发服。[采样工具](../tools/profile.ts)默认使用该服的 PID，也可显式选择外部 JVM。[离线分析](../tools/RecordingSummary.java)逐条读取 JFR，只向[报告工具](../tools/recording.ts)传递聚合值，不进入模组 JAR。[独立验证](../tools/smoke.ts)从 stageSmoke 读取目标和预期版本，用独立安装的 Forge 加载重映射 JAR。[整合包工具](../tools/pack.ts)从 packArtifact 获取独立暂存的正式 JAR，Forge 启动参数由 forgeArguments 解析。三种实例共享[控制台操作](../tools/console.ts)，各自拥有实例目录、命名管道和输出日志。只有命令等待结果时读取新增日志，控制工具退出后不留管理进程。操作见[开发指南](development.md)。

### 游戏内测试与注入

[Forge 测试构建](../targets/1.20.1/forge/gametest.gradle)把 `src/gameTest` 编译成独立测试模组。它可以引用目标代码，正式模组和 core 不依赖测试类。结构模板只同步到 GameTest 工作目录。发布 JAR 只包含主源码集和 core，构建时检查是否混入测试内容。

Mixin 的注解处理器和 ASM 取自目标的 Forge 编译依赖。处理器读取与目标重映射相同的 TSRG 映射，生成 refmap，将注解中的方法名映射到独立服务器使用的符号。重映射测试 JAR 时还要处理普通字节码引用。两条路径分别用[游戏内测试和独立冒烟](development.md#gametest-与-mixin)验证。

[启动探针](../targets/1.20.1/forge/src/gameTest/java/io/github/tatsukimeng/tickstride/gametest/mixin/ServerStartupMixin.java)仅验证注入链路。[正式配置](../targets/1.20.1/forge/src/main/resources/tickstride.mixins.json)只在独立服加载，WorldgenMixins 在变换前按组件开关筛选。正式 JAR 与测试 JAR 共享编译映射，各自打包独立 refmap。

### 自动化性能实验

[实验工具](../tools/benchmark.ts)管理快照、产物和进程。目标的测试模组负责[读取游戏时序](research/forge-1.20.1-tick.md)，只在实验启动参数指定窗口时注册监听器。两个 long 数组按测量 Tick 数预分配，采样结束后才写文件。[离线统计](../tools/ticks.ts)计算分位数和组间波动。JFR 分析和逐 Tick 测量使用不同的数据源，二者独立运行。

[世界生成实验](../scenarios/worldgen/bench.md)由 [CLI](../tools/worldgen.ts) 选择单轮或配对。[参数解析](../tools/worldgen/options.ts)展开开关依赖，[队列](../tools/worldgen/queue.ts)冻结输入，[单轮执行器](../tools/worldgen/run.ts)拥有一个临时实例。Forge 的 WorldgenRun 在首批请求前启用候选，预热后才启动诊断录制。只取整批时间时跳过录制和区块快照。

[插值计算](../core/src/bench/java/io/github/tatsukimeng/tickstride/bench/CellInterpolation.java)由 core 的 bench 源码集和 Forge 的 gameTest 源码集共同编译。[采集命令](../targets/1.20.1/forge/src/gameTest/java/io/github/tatsukimeng/tickstride/gametest/worldgen/noise/CellSession.java)持有游戏对象与原版参考结果。离线入口只读取数值。[JMH](../core/src/jmh/java/io/github/tatsukimeng/tickstride/bench/CellBenchmark.java)独立使用 jmh 源码集，开发工具和游戏运行时无需加载它。

## 基础设施的目录规划

下表用于决定功能出现时放在哪里。路径是候选位置，只有满足引入条件的工作才创建对应文件。目录不承担版本表的职责。

| 触发需求 | 建议位置 | 职责与验收 |
| --- | --- | --- |
| 已确认游戏公开事件无法覆盖所需位置 | 目标的 Loader 包内 `mixin/<领域>/`，配置放目标 `src/main/resources/` | 注入只接入游戏行为。核对目标签名、执行线程、映射和正式 JAR 下的注入效果。测试专用探针不随发布包加载。 |
| 手工实验无法稳定重现 | `scenarios/<场景>/` 和 [实验工具](../tools/benchmark.ts) | 场景定义输入和观测指标，工具执行对照，结果放 `.local/reports/`。共享执行逻辑只保留一份。 |
| 第二个 MC 或 Loader 目标有实际使用需求 | `targets/<MC 版本>/<Loader>/` | 通过目标内的 `target.properties` 提供路径和运行参数。CLI、热替换与 CI 使用同一选择结果，分别验证两个目标的编译、运行与产物。 |
