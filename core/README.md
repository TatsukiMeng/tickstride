# 共享核心

从仓库根目录运行 `./dev core`。这个[独立 Java 工程](build.gradle)不需要 Minecraft 或 Loader 依赖。游戏回调、线程切换和服务端实例由[目标模块](../targets/AGENTS.md)持有。

[Percentiles.nearestRank](src/main/java/io/github/tatsukimeng/tickstride/metrics/Percentiles.java) 通过排序副本计算最近秩分位数，保留输入顺序。101 个样本按升序取 P95 时选第 96 个。空数组返回空值，百分位超出 1 到 100 时抛出异常。排序需要复制样本，调用方应把统计计算放在读取快照时。

修改统计口径时，同步核对[边界用例](src/test/java/io/github/tatsukimeng/tickstride/metrics/PercentilesTest.java)和用于比较的历史数据。不同口径的数据不能直接计算优化幅度。

[插值实验](../scenarios/worldgen/bench.md#地形插值的局部迭代)的共享方法放在 `src/bench/java`。离线复核与组件服都调用同一份源码，`src/jmh/java` 负责 JMH 的输入准备、预热和测量。测试、微基准和正式核心分别使用自己的类路径。

[BlockDifferences](src/bench/java/io/github/tatsukimeng/tickstride/bench/BlockDifferences.java) 接收按位置对齐的状态数组。主基准决定初始差异，重复基准只检查待复现的下标。快照格式、区块高度与世界坐标由[目标读取器](../targets/1.20.1/forge/src/gameTest/java/io/github/tatsukimeng/tickstride/gametest/worldgen/scheduler/SnapshotDiff.java)处理。
