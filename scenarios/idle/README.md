# 纯 Forge 空服对照

用于测量无人在线时的背景开销，或检查测量工具本身的波动。服务器使用[固定配置](server.properties)，只监听本机 25588 端口。先按[开发指南](../../docs/development.md#正式-jar-冒烟测试)完成一次 `./dev smoke`。实验复用该本机 Forge 安装和 EULA，不读写冒烟世界或 mods 目录。

## 执行

[产物对照](../../docs/specs/profiling/0003-paired-benchmark.md)每轮启动两次测量进程。首次准备快照还需额外启动一次。先按[停止条件](../README.md#何时继续或停止)判断是否值得扩大样本。

```sh
./dev benchmark suite idle --rounds 1
```

默认进行三轮。每轮两组分别启动独立 JVM，预热 200 Tick，再测量 600 Tick。用 `--warmup` 和 `--ticks` 调整窗口。两组都加载同一测试探针。默认基线不安装 Tickstride，候选使用目标构建的正式 JAR。奇数轮基线先运行，偶数轮候选先运行。用 `--baseline` 和 `--candidate` 指定已有的 Tickstride 正式 JAR，两者可单独指定。使用相同 JAR 可观察重复测量的波动。

首次运行先从固定种子生成世界，正常停服后得到 snapshot/world。每次测量前复制该世界，不沿用上一组的结果。即使种子相同，生成后停服的时机会影响初始状态。跨实验复测时传入本机旧实验目录，复用其配置与快照。

```sh
./dev benchmark suite idle --reuse "$RUN" --baseline "$BASE_JAR" --candidate "$CANDIDATE_JAR"
```

RUN 指向旧的 idle 实验目录，BASE_JAR 与 CANDIDATE_JAR 是要对照的两份正式产物。复测默认组合时省略这两个 JAR 参数。上例重新测量三轮，旧轮次保留在原报告中。运行中按 Ctrl-C 会请求停服。启动、采样或保存失败时查看对应组的 console.log，排除问题后重新执行。各组串行占用同一端口，测量时避免同时运行其他高负载任务。

## 读报告

输出位于 `.local/reports/idle-*/`。先看 environment.json 中的目标、主机、JVM 启动参数、预热和测量窗口，再核对各组 ticks.json 的实际模组版本、种子及初始游戏时间。Git 提交描述工具工作区，外部 JAR 以实验目录中的副本为准。

- `ticks.json` 保留[逐 Tick 采样](../../docs/specs/profiling/0002-tick-samples.md)的原始纳秒值。durationNs 来自游戏内部计时，startNs 相对首个采样起点。相邻起点相减得到[启动间隔](../../docs/research/forge-1.20.1-tick.md#启动间隔)。
- `metrics.json` 包含单次统计。results.json 按执行顺序收集所有组。report.md 展示每轮结果、各组均值、最小值、最大值和平均差值。P99 先逐次计算再汇总。
- 样本少于 100 个时，按最近秩计算的 P99 等于最大值。

实验目录含本机日志、世界、JAR 和指向本机安装的链接，保留在本地。只分享脱敏后的测量结果。
