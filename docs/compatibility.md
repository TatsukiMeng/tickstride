# 构建目标与兼容性

| 维度 | Minecraft 1.20.1 Forge |
| --- | --- |
| 编译基线 | 游戏 JDK 17、Forge 47.4.32、官方 1.20.1 映射 |
| 加载声明 | Minecraft 严格匹配 1.20.1，Forge 从 47.3.22 起且小于 48 |
| 部署目标 | 独立服务端，期望匹配整合包的客户端无需额外安装 Tickstride |

[构建脚本](../targets/1.20.1/forge/build.gradle)选择编译依赖，[模组元数据](../targets/1.20.1/forge/src/main/resources/META-INF/mods.toml)声明加载条件。两者都不能证明某个整合包可以联机。

第三方功能能否共同生效、谁替换谁及具体冲突，按[模块兼容记录](research/modules/README.md#怎样记录兼容性)维护。示例见[世界生成组件](research/modules/worldgen/compatibility.md)。

## 记录一次兼容性验证

先写明日期、提交或 JAR 摘要、JDK、游戏版本、Loader 与整合包精确版本。按实际执行的层次报告结果。

- **开发服**：记录事件注册和命令回显。开发类路径与发布包分开记录。
- **独立 JAR**：检查启动日志、命令回显、保存退出和同一世界重载。
- **整合包联机**：在相同整合包上用未加装 Tickstride 的客户端加入，记录连接、跨区块操作和重进结果。若只运行了服务端，客户端结果写为未测。

将特定构建的结果放在对应验证记录或 PR 中。性能收益按[对应工作负载](../scenarios/README.md)单独验证。

## JNI 联调记录

2026-12-31，Rust 1.101.0、jni 0.22.5、Java 17。用[批量计数用例](../native/test/BatchCheck.java)对照 45 组输入，覆盖空数组、极值和 512 元素分段边界。GameTest 使用 Minecraft 1.20.1 和 Forge 47.4.32。

| 平台 | 环境 | 验证结果 |
| --- | --- | --- |
| macOS ARM64 | Apple M4 | 本机构建、JNI 对照和 Forge 内调用通过。普通 GameTest、Mixin 和正式冒烟通过 |
| macOS x86_64 | Apple Silicon 转译执行 x86_64 Java 17 | 交叉构建 dylib，JNI 对照通过。未覆盖 Intel 真机 |
| Linux ARM64 | Docker Desktop，Debian 12 | 容器内构建 so，JNI 对照通过 |
| Linux x86_64 | Docker Desktop，Debian 12，转译 | 容器内构建 so，JNI 对照通过。未覆盖 x86_64 真机 |
| Windows x86_64 和 ARM64 | MSVC 交叉目标 | cargo check 通过。未在 Windows 链接 DLL、加载或运行游戏 |

该记录只覆盖表中列出的步骤。其他平台接入时按[新机器首次验证](../native/README.md#新机器首次验证)记录执行方式与未覆盖项。
