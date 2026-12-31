# 开发与调试

先按[贡献指南](../CONTRIBUTING.md)准备 JDK 和 Bun。以下命令从根目录运行，参数由 [dev](../dev) 分派。

| 命令 | 用途 |
| --- | --- |
| `./dev core` | 在独立 Gradle 工程中编译纯 Java 核心、检查格式和运行 JUnit |
| `./dev format` / `./dev format:check` | Spotless 和 Palantir 处理 Java，Oxfmt 处理 TS |
| `./dev lint` | Oxlint、TypeScript 类型检查和 Java 编译警告检查 |
| `./dev test` | 运行目标及 core 测试，NO-SOURCE 表示该模块没有用例 |
| `./dev build` | 编译并打包，执行 Forge 重映射 |
| `./dev check` | 检查 TS、Java、测试、打包和 JAR 内容，与 CI 共用入口 |
| `./dev gradle tasks --all` | 查看底层 Gradle 任务 |
| `./dev sources` | 同步 ForgeGradle 生成的映射源码包到本地研究目录 |

在 `.local/sources/1.20.1/forge/` 用 rg 搜索 ServerChunkCache、ChunkMap 等符号。反编译结果只作本机研究，遇到还原歧义用 javap 对照目标字节码。同步会清理目录中的旧文件，研究笔记请单独存放。

## 独立服务端

运行 `./dev server`，工作目录为 `targets/1.20.1/forge/run/`。首次启动按服务端提示阅读并决定是否接受 EULA。仅本机测试在该目录 server.properties 设置 `server-ip=127.0.0.1`。使用独立世界，控制台可用 `tickstride version` 查询版本，权限等级为 2。用 `stop` 保存退出。

## 热替换

1. 执行 `./dev server --debug-jvm`。开发 JVM 在本机 5005 端口监听，自动继续启动。
2. 修改已经加载的普通 Java 类的方法体。另开终端执行 `./dev reload io.github.tatsukimeng.tickstride.forge.Tickstride`，将最后一个参数换成实际类名。
3. 再次触发该方法，检查行为。jdb 输出只表示调试过程，不能代替验证。替换保留对象状态，回退时还原源码并再次替换。

字段、签名、Mixin、启动注册和资源变更请重启。调试失败时检查类是否加载、端口和构建输出。性能对比使用关闭调试的正式 JAR。发布前另在匹配的完整整合包服务器测试 JAR 加载、无模组客户端连接与保存重载。
