# 开发与调试

先按[贡献指南](../CONTRIBUTING.md)准备 JDK 和 Bun。以下命令从根目录运行，参数由 [dev](../dev) 分派。

| 命令 | 用途 |
| --- | --- |
| `./dev core` | 在独立 Gradle 工程中编译纯 Java 核心、检查格式和运行 JUnit |
| `./dev format` / `./dev format:check` | Spotless 和 Palantir 处理 Java，Oxfmt 处理 TS |
| `./dev lint` | Oxlint、TypeScript 类型检查和 Java 编译警告检查 |
| `./dev test` | 运行目标及 core 测试，NO-SOURCE 表示该模块没有用例 |
| `./dev build` | 编译并打包，执行 Forge 重映射 |
| `./dev check` | 执行 TS 检查、Bun 测试、Java 检查与测试、打包和 JAR 检查，与 CI 共用入口 |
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

## 后台开发服与 JVM 诊断

macOS 和 Linux 可用命名管道控制开发服。前台运行仍用 `./dev server`。后台模式复用同一开发世界，两种方式不要同时启动。首次启动请按上面的 EULA 说明处理。新建配置默认绑定本机，已有 server.properties 沿用原设置。

```sh
./dev server start --debug-jvm
./dev server status
./dev server exec "tickstride version"
./dev server logs
./dev profile start
./dev threads
./dev heap
./dev profile stop
./dev server restart
./dev server stop
```

`start` 等到服务端报告就绪才返回“已就绪”，最长等待五分钟。`status` 根据启动进程是否存活显示“运行中”或“已停止”。启动失败或超时，检查 `.local/dev-server/console.log` 和 status，按需停服。restart 仅采用这次传入的启动参数。

exec 发送一行控制台输入，显示随后收到的服务器线程日志。日志可能夹杂其他事件，退出码不代表游戏命令成功。无回显时十秒后停止等待，先检查日志再决定是否重发。使用 `./dev server logs -f` 持续查看。stop 请求保存退出，超时后保留进程供诊断。

诊断命令使用游戏自身写出的 tickstride.pid。heap 输出堆摘要，threads 输出线程栈。profile stop 回显录制路径，用 JDK 的 `jfr summary <文件>` 查看。录制保存在 `.local/dev-server/`，可能包含本机信息。

## 正式 JAR 冒烟测试

从根目录执行 `./dev smoke`，Gradle 将重映射产物复制为 `.local/servers/smoke/mods/tickstride.jar`。首次运行按构建目标下载并安装 Forge。阅读 [Minecraft EULA](https://aka.ms/MinecraftEULA) 并同意后，在该实例的 eula.txt 设置 `eula=true`，再执行同一命令。

独立实例使用 25586 端口，新建配置绑定 127.0.0.1。保留该目录专供测试。命令等待就绪、核对版本回显、发送 stop 并等待退出。重跑会加载同一世界。启动错误见实例内 console.log。这里不覆盖客户端联机或第三方整合包。
