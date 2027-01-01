# 逐项测量装饰成本

[装饰流程](../../../docs/research/modules/worldgen/features/README.md) · [矿脉](../../../docs/research/modules/worldgen/features/ore.md) · [固定区域](../scheduler/README.md)

运行 `./dev benchmark suite worldgen --detail`，用相同参数去掉 `--detail` 再测整批交付。探针只装在诊断轮。测第三方时追加本机 JAR 和依赖。

- `tickstride.Decoration` 从进入 applyBiomeDecoration 到返回。按执行区间的并集与峰值看实际并行，和包含排队的 FEATURES 状态事件对照。
- `tickstride.Placement` 每次顶层 placeWithBiomeCheck 或结构起点 placeInChunk 记录一条，保留区块 X、Z、注册名、类型和经过的纳秒数。树木选择器下的具体树种计入上层选择器。结构放置返回 void，成功数留空。
- 随机抽取数是调用前后 WorldgenRandom.getCount 的差。候选越界、群系过滤和放置失败也可能消耗随机数。比较同一坐标的同一注册名时还要核对该次调用前的世界内容。

`report.md` 按类型汇总，列出累计成本最高的 20 个注册名。要按区块追踪一次放置，在结果目录执行以下命令。

```sh
"$JAVA_HOME/bin/jfr" print --events tickstride.Placement generation.jfr
```
