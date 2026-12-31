# 架构与依赖

Tickstride 在构建时选择 Minecraft 版本和 Loader。每个目标产出一个包含共享核心的模组 JAR，Bun 只参与开发工具的执行。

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

## 扩展构建目标

每个 `targets/<MC 版本>/<Loader>/` 独立选择 JDK、Wrapper、映射和插件。目标依赖独立编译的 core，打包时合入其主类。适配新版本时先核对事件时序、区块状态和线程归属，再判断是否能共享实现。只有具体目标间出现相同且验证过的游戏逻辑时才抽取它。兼容范围按[实际测试组合](compatibility.md)记录。

## 开发和验证工具

[开发服控制](../tools/server.ts)通过 Wrapper 启动开发服，使用游戏写出的 PID 调用 jcmd。[独立验证](../tools/smoke.ts)从 stageSmoke 读取目标和预期版本，用独立安装的 Forge 加载重映射 JAR。两者共享[控制台操作](../tools/console.ts)，各自拥有实例目录、命名管道和输出日志。只有命令等待结果时读取新增日志，控制工具退出后不留管理进程。操作见[开发指南](development.md)。

## 基础设施的目录规划

下表用于决定功能出现时放在哪里。路径是候选位置，只有满足引入条件的工作才创建对应文件。目录不承担版本表的职责。

| 触发需求 | 建议位置 | 职责与验收 |
| --- | --- | --- |
| 已确认游戏公开事件无法覆盖所需位置 | 目标的 Loader 包内 `mixin/<领域>/`，配置放目标 `src/main/resources/` | 注入只接入游戏行为。核对目标签名、执行线程、映射和正式 JAR 下的注入效果。测试专用探针不随发布包加载。 |
| 手工实验无法稳定重现 | `scenarios/<场景>/` 和 `tools/benchmark.ts` | 场景定义输入和观测指标，工具执行对照，结果放 `.local/reports/`。共享执行逻辑只保留一份。 |
| 第二个 MC 或 Loader 目标有实际使用需求 | `targets/<MC 版本>/<Loader>/` | 按真实差异调整目标选择。CLI、热替换与 CI 使用同一选择结果，分别验证两个目标的编译、运行与产物。 |
