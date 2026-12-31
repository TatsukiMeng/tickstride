# Forge 的两次 Tick 事件能测到什么？

范围为 Minecraft 1.20.1、Forge 47.3.22、官方映射。根据[本地映射源码](../development.md)核对。以下是源码观察与候选测量方法，不代表运行时采样结果。

## 两种计时窗口

在 `net.minecraft.server.MinecraftServer.tickServer` 里，游戏先取起始时间，再调用 `ForgeEventFactory.onPreServerTick`。随后执行 `tickChildren`、按条件刷新服务器状态和自动保存。游戏写入 `tickTimes` 并更新帧统计后才调用 `onPostServerTick`。

`net.minecraftforge.event.ForgeEventFactory` 将这两次调用分别作为 `ServerTickEvent` 的 START 和 END 投递到事件总线。监听器测到的区间受回调顺序影响，和游戏内部的 `tickTimes` 起止点不同。自动保存也落在这段区间内，因此出现慢 Tick 时，也要排除保存开销。

## 如何检验采样方案

若采用事件计时，按服务端实例配对 START 和 END。重复 START 覆盖旧起点，孤立 END 不生成样本，停服时清理状态。空窗口应显示无样本。用同一时段的 JFR 或 spark 调用栈核对长尾，分别记录主线程计算、任务等待和保存。若要与游戏内部计时严格对齐，需要重新选择采样位置。
