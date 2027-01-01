# 生物感知与决策

生物扎堆后，最近目标筛选是否能只找最小值？

`NearestLivingEntitySensor` 查询附近生物，按距离排序，把列表写入 `NEAREST_LIVING_ENTITIES`，还用它建立 `NEAREST_VISIBLE_LIVING_ENTITIES`。即使眼前的行为只取第一项，其他记忆消费者也可能继续遍历。直接改成最近一个会丢掉信息。

在相同密度下改变遮挡，再固定遮挡改变目标数量。区分[空间查询](entity.md)、距离排序、可见性判定和后续[寻路](pathfinding.md)。同时记录每轮感知写入的目标序列。若主要成本来自模组反复读取同一组数据，先查是否能在一次决策内共享既有结果。跨 Tick 缓存需要解释位置和视线变化。

验证等距目标、遮挡突然消失、首选目标死亡及第三方行为读取第二目标。核对记忆更新与首次反应 Tick。[AI Improvements](../ecosystem/server.md#基地自动化与内存) 的行为开关应单列对照，不能用关闭行为证明计算提速。

[模块索引与实验方法](README.md) · [换包选型](../../mod-guide.md)
