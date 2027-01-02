# 地表规则与并行调度对照 · 2027-01-01

**保留 ModernFix 的地表优化，继续用地表并行测增量。** 在 ModernFix 上加 `surface` 后，四批目标可 Tick 的中位数从 4.755 秒降至 4.227 秒，减少 11.1%。再加按高度短路的 `layers` 反而增加 9.9%。

## 怎么复测

Minecraft 1.20.1，Forge 47.4.32，Temurin 17.0.21.1，Apple M4，10 核，32 GiB，JVM 堆 1–4 GiB。使用[调度实验](../scheduler/README.md)的主世界种子 20261231、预热批和四批请求。合计 144 个目标区块，含外围 400 个 FULL。每个性能组使用三个独立 JVM。M 代表 [ModernFix 5.29.2](https://modrinth.com/mod/modernfix/version/GFNpglP1) 默认配置。

复测净收益时，两组都加载测试探针与 ModernFix。先用 [pair](../bench.md#预览初筛和补测) 预览地表并行相对 ModernFix 的收益，再按需要单独比较规则短路。

```sh
M=.local/ecosystem/modernfix.jar
./dev benchmark suite worldgen pair --plan "$M" --vs --mode surface "$M"
./dev benchmark suite worldgen pair --plan --mode surface "$M" --vs --mode layers "$M"
```

要分离 ModernFix 地表补丁的影响，两侧都保留 surface。将仅含 `mixin.perf.optimize_surface_rules=false` 的 `modernfix-mixins.properties` 放在本机实验目录，单侧加 `--config`。下面左侧关闭该补丁，右侧保留默认配置。

```sh
M=.local/ecosystem/modernfix.jar
./dev benchmark suite worldgen pair --plan \
  --mode surface --config .local/work/surface/modernfix-mixins.properties "$M" --vs --mode surface "$M"
```

复查下表的阶段分布时，用相同的单侧参数运行[诊断轮](../bench.md#单轮计时与诊断)。核对地表状态见[地表快照](../scheduler/README.md#区分地表变化与后续装饰)。

## 地表补丁和根规则各省了多少

表内为各轮合计秒数。每行最后一列是本机 `.local/reports/worldgen-<后缀>/`，对应顺序与耗时一致。`worldgen.json` 保存原始时间和内容对照，`generation.jfr` 保存阶段事件。

| 模式 | 目标可 Tick (s) | 含外围 FULL (s) | 目录后缀 |
| --- | --- | --- | --- |
| Forge | 6.070 / 6.473 / 6.283 | 7.795 / 8.393 / 8.147 | LXDSau、Hl5QkW、Zc9XPi |
| Forge + M | 4.510 / 4.755 / 4.906 | 5.993 / 6.195 / 6.291 | wg5W3q、HkNTE3、JiYfh0 |
| surface | 4.432 / 4.764 / 5.970 | 5.541 / 5.945 / 7.343 | nJ43pQ、NS4W7k、J5eCor |
| layers | 4.869 / 4.923 / 5.167 | 5.994 / 6.091 / 6.344 | eLMkTA、S3uTgV、0uE3RS |
| surface + M | 3.953 / 4.359 / 4.227 | 4.896 / 5.489 / 5.243 | 2SK2oW、AdIZOs、JBxzW4 |
| layers + M | 4.609 / 4.646 / 4.702 | 5.994 / 5.946 / 5.949 | WaduoW、ZRQGAG、6cMt3u |
| surface + M 关闭地表补丁 | 4.918 / 5.205 / 5.225 | 6.142 / 6.717 / 6.594 | FRdEqq、o9u7pd、B9xAmO |

`surface` 的 joB6ne 和 cMmwU4 两轮与 Gradle 构建重叠，分别用 NS4W7k 和 J5eCor 补测。关闭补丁组从 debug.log 核对 `optimize_surface_rules` 跳过、`worldgen_allocation` 继续生效。

每轮记录 784 个 SURFACE 事件。以下为各项三轮中位数。累计按事件历时相加，覆盖把时间重叠的部分只算一次。峰值表示同时活跃的阶段事件数。

| 模式 | P50 (ms) | P95 (ms) | 累计 (s) | 覆盖 (s) | 峰值 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Forge | 3.979 | 6.508 | 3.374 | 3.374 | 1 |
| Forge + M | 1.762 | 3.922 | 1.652 | 1.652 | 1 |
| surface | 6.439 | 17.495 | 6.124 | 2.404 | 9 |
| layers | 5.974 | 25.811 | 6.387 | 2.408 | 9 |
| surface + M | 2.883 | 13.801 | 3.386 | 1.116 | 9 |
| layers + M | 3.246 | 33.701 | 4.986 | 1.310 | 9 |
| surface + M 关闭地表补丁 | 6.016 | 15.771 | 5.724 | 1.858 | 9 |

- **复用地表补丁。** 同用 `surface`，开启 ModernFix 地表补丁后，地表覆盖时间缩短 39.9%，目标就绪耗时降低 18.8%。
- **保留调度实验。** 与单装 ModernFix 相比，`surface` 让更多地表任务同时执行。累计历时翻倍，覆盖时间缩短 32.4%，含外围 FULL 耗时降低 15.4%。
- **停止采用这版高度短路。** 未装 ModernFix 时，`layers` 的地表 P50 降低 7.2%，覆盖时间几乎不变。装上 ModernFix 后三轮就绪时间均长于 `surface + M` 的最慢一轮。近地表仍需执行完整规则，额外的高度判断也落在这条路径上。

## 执行与分配采样

另起 JVM 加入 `-XX:StartFlightRecording=settings=profile,filename=profile.jfr`。在实验窗口的 `generation.jfr` 中筛选调用栈含 SurfaceSystem 的 `jdk.ExecutionSample` 和 `jdk.ObjectAllocationSample`，按栈顶方法计数，按分配样本的 weight 求和。

| 组合 | 执行样本 | 栈顶为 TestRule | 分配权重 (GB) | 目录后缀 |
| --- | ---: | ---: | ---: | --- |
| surface | 347 | 46 | 3.191 | s9yl1v |
| surface + M | 146 | 44 | 0.320 | SM35Fy |
| layers + M | 193 | 42 | 0.257 | ksNoLH |

第一组中数组迭代器、Context 的 lambda 与惰性 Supplier 合计约 2.85 GB。ModernFix 已覆盖这些分配。高度短路组仍有 42 个样本停在 TestRule。继续改规则树之前，先看地表并发对任务长尾的影响。

## 地表并发与长尾

取 `surface + M` 每轮耗时最长的 40 个地表事件，统计开始时仍活跃的 SURFACE 事件（含自身）和正在执行的后台噪声填充。合计至少 8 个任务的占 95/120，其余事件中占 1,012/2,232。

原测量在同一个后台池中限制地表并发，保留 ModernFix 默认配置。九次独立进程的调度顺序为 `surface2 surface4 surface`、`surface surface4 surface2`、`surface4 surface2 surface`。换机器验证时，先选一个上限与直接派发对照。

```sh
M=.local/ecosystem/modernfix.jar
./dev benchmark suite worldgen pair --plan --mode surface "$M" --vs --mode surface2 "$M"
```

本轮重新测量直接派发，作为同一轮交替运行的对照。两种限制都在原后台池内完成，JFR 峰值逐轮等于 2、4、9。

| 模式 | 目标可 Tick (s) | 含外围 FULL (s) | 地表 P95 中位数 (ms) | 覆盖中位数 (s) | 目录后缀 |
| --- | --- | --- | ---: | ---: | --- |
| surface2 | 4.451 / 4.368 / 4.357 | 5.536 / 5.497 / 5.544 | 8.135 | 1.496 | 5LhBzr、DkpGVv、0NG6Rk |
| surface4 | 4.261 / 4.456 / 4.416 | 5.440 / 5.602 / 5.493 | 15.375 | 1.298 | 49IsSj、EfhN2z、dzvjR3 |
| surface | 4.453 / 4.415 / 4.563 | 5.638 / 5.596 / 5.787 | 21.613 | 1.210 | qaO5zr、mq46KU、uDsGvx |

两路的地表 P95 降低 62.4%，覆盖时间增加 23.6%。邮箱排队发生在地表事件开始前。两路与四路的整批目标就绪中位数分别缩短 85 ms 和 37 ms，直接派发自身的极差为 148 ms。保留直接派发，两种上限留给不同核心数的机器对照。

## 地表输出

使用 `--verify-surface` 和基准 iBpgKA。分别验证 surface + M（LRAar0）、layers（DpIcyo）、layers + M（46bA89）、surface2 + M（nGgqtv）和 surface4 + M（rIsa8V）。每组 14,155,776 个地表方块位置与基准一致，群系和结构相同。最终方块实体变化落在[同一段矿井的两个刷怪笼位置](../scheduler/variation.md#跨区矿井的刷怪笼)。

换种子 42，比较 Forge（WxzW0Y）与 layers + M（AIJfwC）。144 个区块的地表方块、群系、结构和方块实体均相同。
