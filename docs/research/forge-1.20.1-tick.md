# Forge 的两次 Tick 事件能测到什么？

范围为 Minecraft 1.20.1、Forge 47.4.32、官方映射。用[本地映射源码](../development.md)中的 MinecraftServer.tickServer 和 ForgeEventFactory 核对时序。

## 游戏内部耗时

游戏先读取单调时钟，再调用 onPreServerTick 投递 START。随后递增 tickCount，执行 tickChildren、状态刷新和按条件触发的自动保存。它把耗时写入 `tickTimes[tickCount % 100]`，更新平滑值和帧统计，最后通过 onPostServerTick 投递 END。

[实验采样器](../../targets/1.20.1/forge/src/gameTest/java/io/github/tatsukimeng/tickstride/gametest/TickRecorder.java)在 END 直接读取刚写完的槽位，每次立即复制一个 long。游戏只保留最近 100 次耗时，因此不能等窗口结束后一次性读取。该值包含 START 回调和自动保存，不含 END 回调及随后等待。JFR 的 ServerTickTime 是平滑值，不能替代这组样本。

## 启动间隔

相邻两次 START 回调的单调时钟差包含调度、等待和其他工作。回调在事件总线中的顺序会影响时间边界。服务器空闲时，即使内部计算不到 1 ms，相邻回调仍可能相隔约 50 ms。

预热 W 次，采样 N 次。START 看到的计数范围为 W 至 W+N−1，END 看到 W+1 至 W+N。N 次 START 只能计算 N−1 个窗口内间隔。切换版本时重新核对事件顺序、计数递增位置和数组下标。
