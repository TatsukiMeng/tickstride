# 开发与调试

先按[贡献指南](../CONTRIBUTING.md)准备 JDK 和 Bun。以下命令从根目录运行，参数由 [dev](../dev) 分派。

| 命令 | 用途 |
| --- | --- |
| `./dev core` | 在独立 Gradle 工程中编译纯 Java 核心、检查格式和运行 JUnit |
| `./dev format` / `./dev format:check` | Spotless 和 Palantir 处理 Java，Oxfmt 处理 TS |
| `./dev lint` | Oxlint、TypeScript 类型检查和 Java 编译警告检查 |
| `./dev test` | 运行目标及 core 测试，NO-SOURCE 表示该模块没有用例 |
| `./dev build` | 编译并打包，执行 Forge 重映射 |
| `./dev check` | 执行 TS 检查、Bun 测试、Java 检查与单测、测试模组编译、打包和 JAR 检查，与 CI 共用入口 |
| `./dev gametest` | 启动独立的纯 Forge GameTestServer，执行游戏内测试并退出 |
| `./dev smoke --mixin` | 在独立 Forge 实例验证重映射后的测试注入和正式 JAR 版本 |
| `./dev benchmark suite worldgen --help` | [按场景选命令](../scenarios/worldgen/bench.md)或[预览多组合队列](../scenarios/worldgen/matrix.md) |
| `./dev benchmark suite worldgen audit` | [读取本机报告](../scenarios/analysis.md)，核对构建、快照与组件返回值 |
| `./dev benchmark export` | [导出正式实测](../scenarios/export.md)，同步 README 与官网 |
| `./dev benchmark cells` | [采集插值输入、回放和热替换](../scenarios/worldgen/bench.md#地形插值的局部迭代) |
| `./dev gradle tasks --all` | 查看底层 Gradle 任务 |
| `./dev sources` | 同步 ForgeGradle 生成的映射源码包到本地研究目录 |

## Rust 与 JNI

按[跨平台联调](../native/README.md)执行 `./dev native check` 和 `./dev native gametest`。[批量计算约定](specs/tooling/0002-rust-jni.md)定义了输入、结果和动态库加载行为。普通构建和检查不调用 Cargo。修改 Rust 后重新编译并重启测试 JVM，Java 热替换不会更新已加载的动态库。

## 选择目标

按[目标选择约定](specs/tooling/0001-target-selection.md)，省略目标时使用纯 Forge 1.20.1。`./dev --target 1.20.1/forge build` 和 `./dev build` 选择同一工程。也可在 server、reload、gametest、smoke、benchmark 等命令前指定目标。找不到对应配置时直接退出。

[目标配置](../targets/1.20.1/forge/target.properties)由根脚本和 Gradle 共用，只写无空格的键值对。Wrapper、开发服工作目录和编译产物路径相对目标目录，后台状态和冒烟实例路径相对仓库根目录。新增目标时给它独立的运行目录。热替换按完整类名查找目标输出和 core 输出，调试端口同一时间只接一个开发服。

在 `.local/sources/1.20.1/forge/` 用 rg 搜索 ServerChunkCache、ChunkMap 等符号。反编译结果只作本机研究，遇到还原歧义用 javap 对照目标字节码。同步会清理目录中的旧文件，研究笔记请单独存放。

## 独立服务端

运行 `./dev server`，工作目录为 `targets/1.20.1/forge/run/`。首次启动按服务端提示阅读并决定是否接受 EULA。仅本机测试在该目录 server.properties 设置 `server-ip=127.0.0.1`。使用独立世界，控制台可用 `tickstride version` 查询版本，权限等级为 2。用 `stop` 保存退出。

## 热替换

1. 执行 `./dev server --debug-jvm`。开发 JVM 在本机 5005 端口监听，自动继续启动。
2. 修改已经加载的普通 Java 类的方法体。另开终端执行 `./dev reload io.github.tatsukimeng.tickstride.forge.Tickstride`，将最后一个参数换成实际类名。
3. 再次触发该方法，检查行为。替换保留对象状态，回退时还原源码并再次替换。

字段、签名、Mixin、启动注册和资源变更请重启。调试失败时检查类是否加载、端口和构建输出。插值实验使用[独立组件服](../scenarios/worldgen/bench.md#地形插值的局部迭代)。验证[正式优化](optimization.md#转入正式模组)时关闭调试并加载正式 JAR，发布前在匹配的整合包中测试加载、未安装 Tickstride 的客户端连接与保存重载。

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

## GameTest 与 Mixin

修改游戏行为时运行 `./dev gametest`。测试服在目标的 `build/gametest/run/` 下创建世界，只运行 `tickstride_tests` 命名空间的测试。必选用例失败时命令返回非零，查看该目录的 `logs/latest.log`，按用例名、相对坐标和失败 Tick 定位。日常 `./dev check` 编译测试模组，游戏内行为和重映射后的注入按[测试约定](specs/testing/0002-mixin-gametest.md)分开验证。

在 [ServerTests](../targets/1.20.1/forge/src/gameTest/java/io/github/tatsukimeng/tickstride/gametest/ServerTests.java) 中可以看到两种断言。启动用例检查 Mixin 回调，红石灯用例检查通电、断电瞬间与延迟更新后的方块状态。新增世界行为用例时，在测试类使用 `@GameTestHolder("tickstride_tests")` 和 `@PrefixGameTestTemplate(false)`。`@GameTest(template = "empty")` 对应 [empty.snbt](../targets/1.20.1/forge/src/gameTest/gameteststructures/empty.snbt)。坐标相对结构原点，异步断言在最后一次检查通过后调用 `helper.succeed()`。

调查注入位置时运行 `./dev gametest -PexportMixins`，再用 JDK 17 检查变换后的方法调用。

```sh
javap -p -c targets/1.20.1/forge/build/gametest/run/.mixin.out/class/net/minecraft/server/MinecraftServer.class
```

搜索 `tickstride$onStart` 可定位启动探针。开发环境使用官方命名，独立 Forge 使用 SRG 命名。修改注入点或映射时，再运行 `./dev smoke --mixin`。该命令在冒烟实例中使用独立的 `mixin-world`，临时加入重映射测试模组，检查启动回调和正式模组版本，停服后撤下测试模组。强制中断后若有残留，确认实例已停止再移除 `.local/servers/smoke/mods/tickstride-tests.jar`。最后运行 `./dev smoke` 单独验证正式产物。

## 采样和对照

先按 [Bench 指南](../scenarios/README.md)选择负载。对照空服背景开销时，用 `./dev benchmark suite idle --rounds 1` 初筛。默认基线只装探针，候选加装本次构建的正式 JAR。比较两份指定产物见[空服场景](../scenarios/idle/README.md)。

[世界生成指南](../scenarios/worldgen/bench.md)说明如何复用旧数据和补测。单项实验用 `pair --plan` 预览，初筛时指定 `--pairs 1`。多组合实测用[清单](../scenarios/worldgen/matrix.md)指定正式构建、探针和上游。参考[实测分析](../scenarios/analysis.md)读取原始报告。

已有诊断目录时用 `./dev benchmark suite worldgen diff "$CANDIDATE" "$BASE" "$REPEAT"` [离线逐格核对](../scenarios/worldgen/bench.md#离线逐格核对)，列出重复基准中未复现的方块坐标。

已有 `--detail` 录制时用 `./dev benchmark suite worldgen placements minecraft:random_selector "$BASE" "$CANDIDATE"` [按命名空间和注册名拆分装饰成本](../scenarios/worldgen/features/README.md#离线分析顶层放置)。

运行 `./dev benchmark suite worldgen --timing` 只取目标就绪和外围 FULL。运行 `./dev benchmark suite worldgen` 测量生成任务排队、执行与区块就绪时间。地表并发与规则、雕刻调度（`split`、`pipeline`）、第三方 JAR 和阶段快照（`--verify-carvers`）见[调度实验](../scenarios/worldgen/scheduler/README.md)。用 `--aquifer check` 逐点核对原判定，`--aquifer air` 测[高空短路](../scenarios/worldgen/aquifer/README.md)。加 `--amplified` 在放大世界验证高山地形。用 `--detail` 区分[结构与特征放置](../scenarios/worldgen/features/README.md)，用 `--verify-noise` 核对[原始填充结果](../scenarios/worldgen/noise/README.md)。

要分析运行中的 JVM，使用 JFR。缺少录制时用 `./dev server start` 启动后台开发服，等工作负载稳定后再采样。以下两次录制用来检查同一负载下的波动。

```sh
./dev benchmark run idle --seconds 30 --label "纯 Forge 基线"
./dev benchmark run idle --seconds 30 --label "纯 Forge 复测"
```

把两次 run 输出的目录分别赋给 BASE 和 CANDIDATE，再用 `./dev benchmark compare "$BASE" "$CANDIDATE"` 比较。已有两份报告时可直接比较。

默认录制 30 秒。场景名只标记负载，玩家操作或自动化负载由实验者按[场景](../scenarios/README.md)安排。每轮在 `.local/reports/` 下保留 environment.json、recording.jfr、metrics.json 和 report.md。Git 信息描述采样工具所在工作区。用标签记录实际运行的包版本、模组组合、世界和预热条件，外部 JVM 可能运行另一份产物。

`profile start` 和 `profile stop` 控制名为 Tickstride 的手动录制。重复启动时先保存上次录制。定时实验独立命名，采样中按 Ctrl-C 会尝试保存部分 JFR。并行录制可能改变 JVM 的采样开销，正式对照时分开运行。

下面从两份 run 报告中读取录制。对于手动采样，把录制路径换成 profile stop 返回的文件。

```sh
./dev profile report "$BASE/recording.jfr"
./dev profile hotspots "$BASE/recording.jfr"
./dev profile compare "$BASE/recording.jfr" "$CANDIDATE/recording.jfr"
```

离线分析只需 JDK 和 Bun。速率按首次 JVM 信息事件到最后事件结束的跨度估算，缺少起点时不计算速率。执行样本计数反映采样时的栈顶分布，Tick 事件记录平滑值。事件数为零可能由录制设置造成。原始 JFR 和线程栈可能包含敏感信息，留在本机。

## 按需使用整合包

大型整合包只用于专项研究、适配和 Benchmark。日常开发服、热替换、检查和冒烟测试均不启动整合包。已有本机服务端可直接给 `benchmark run`、`profile start|stop`、`threads` 和 `heap` 追加 `--pid <游戏 JVM 的 PID>`，需要本机用户有权连接目标 JVM。手动录制指定 PID 后保存到 `.local/profiles/`。

需要管理标准 Forge 实例时，把独立副本放在 `.local/servers/<实例>/`，使用独立世界和空闲端口，在 server.properties 写入 `server-ip=127.0.0.1`。按该实例的 EULA 提示操作。工具从 run.sh 提取 Forge 的 unix_args.txt 路径，配合 user_jvm_args.txt 启动，不执行脚本中的其他命令。需要自定义启动逻辑的包请沿用原启动方式并指定 PID。

以本地副本 `closing-song` 为例，先测原包。每次启动后从该副本的 tickstride.pid 读取游戏进程号。

```sh
./dev pack closing-song start
./dev pack closing-song status
./dev benchmark run idle --pid "$(cat .local/servers/closing-song/tickstride.pid)" --label "原包"
./dev pack closing-song stop
```

按场景还原初始条件，再装入正式 JAR 测量。

```sh
./dev pack closing-song install
./dev pack closing-song start
./dev pack closing-song exec "tickstride version"
./dev benchmark run idle --pid "$(cat .local/servers/closing-song/tickstride.pid)" --label "加入 Tickstride"
./dev pack closing-song stop
./dev pack closing-song remove
```

安装只写副本的 mods/tickstride.jar 和安装标记，遇到同名文件会失败。撤下前不要手动替换该文件。
