# 共享核心

从仓库根目录运行 `./dev core`。这个[独立 Java 工程](build.gradle)不需要 Minecraft 或 Loader 依赖。游戏回调、线程切换和服务端实例由[目标模块](../targets/AGENTS.md)持有。

[Percentiles.nearestRank](src/main/java/io/github/tatsukimeng/tickstride/metrics/Percentiles.java) 通过排序副本计算最近秩分位数，保留输入顺序。101 个样本按升序取 P95 时选第 96 个。空数组返回空值，百分位超出 1 到 100 时抛出异常。排序需要复制样本，调用方应把统计计算放在读取快照时。

修改统计口径时，同步核对[边界用例](src/test/java/io/github/tatsukimeng/tickstride/metrics/PercentilesTest.java)和用于比较的历史数据。不同口径的数据不能直接计算优化幅度。
