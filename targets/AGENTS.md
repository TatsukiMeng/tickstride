# Minecraft 目标适配

从目标目录的 `build.gradle` 核对 MC、Loader、Mappings 和 JDK。对 Forge 1.20.1，先看 [Tickstride.java](1.20.1/forge/src/main/java/io/github/tatsukimeng/tickstride/forge/Tickstride.java) 的事件注册，再追具体回调。不要凭其他版本的类名猜签名。

## 追踪游戏行为

- 用 [开发指南](../docs/development.md) 准备目标源码。沿一条真实入口追到状态读取或写入处，标明执行线程、调度者及返回条件。反编译代码有歧义时核对映射后类的字节码。
- 例如调查同步取区块时，区分 `ServerChunkCache.getChunk` 的缓存命中、跨线程转交和主线程等待。检查 `ChunkHolder.getOrScheduleFuture` 是否复用了已有任务。遇到 `managedBlock` 继续看事件循环是否仍在处理队列，不能把整个调用耗时当作空等。
- 改动并发行为时说明谁拥有世界状态、任务完成后由谁写回，以及卸载、取消或停服时怎样处理。保持游戏对象在目标层，给 core 传普通 Java 数据。

## 热路径

遵循[防护举证规则](../docs/engineering.md)。追到循环和回调的实际调用频率，区分每次配置加载、每 Tick、每实体和每区块的成本。异步返回时只核对等待期间可能变化、且会影响写回的事实。不要借机重新扫描整个世界或复制完整对象图。

## 选择验证路径

实验入口、诊断探针与正式入口分开验证。把实验优化移到主源码集时，按[正式产物验证](../docs/optimization.md#转入正式模组)确认实际执行的实现。

Forge 1.20.1 的游戏行为改动运行 [GameTest](../docs/development.md#gametest-与-mixin)。修改注入或映射时还要执行 `./dev smoke --mixin`，只在测试源码集放探针和测试结构。

新增世界生成探针时，按[原始指标](../scenarios/analysis.md)选测量边界。把注入放进测试源码集，在 `ProbeSelector` 和 CLI 隔开纯计时与诊断，核对实际事件字段与离线解析。涉及区块保存时用[只读检查和副本重进](../scenarios/worldgen/bench.md#检查保存和重进)。

命令改动分别核对控制台和玩家权限。热替换只能验证被重新执行的方法。启动注册、资源与注入点需要重启。涉及重映射或加载兼容性时，使用构建出的 JAR 在独立实例复现；涉及世界写入时，正常停服并重进检查。各项结果的适用范围见[兼容性](../docs/compatibility.md)。
