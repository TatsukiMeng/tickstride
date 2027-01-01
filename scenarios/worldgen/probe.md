# Forge 1.20.1 生成事件采样验证

2026-12-31，macOS ARM64，Temurin 17.0.21.1，Forge 47.4.32 独立冒烟服，Tickstride 0.1.0-SNAPSHOT 版本入口，未加入其他优化模组。默认主世界，随机种子，视距和模拟距离均为 4。验证内置事件范围，单轮结果不参与性能排序。

在独立新世界启动完成后执行以下控制台命令。只在确认未生成的测试坐标使用，坐标单位是方块。

```text
jfr start
forceload add 160000 160000 160063 160063
```

等待加载后，分别执行以下命令。两个查询回显游戏时间说明对应位置已加载，只抽查首尾，不证明整批完成时间。

```text
execute if loaded 160000 80 160000 run time query gametime
execute if loaded 160063 80 160063 run time query gametime
jfr stop
forceload remove 160000 160000 160063 160063
save-all flush
stop
```

重启同一存档再录一次相同请求。第二轮移除强加载后正常停服。两轮均有两次时间回显和正常保存记录。

| 生成事件 | 首次整个录制 | 首次目标 4×4 区块 | 同存档重载整个录制 |
| --- | ---: | ---: | ---: |
| STRUCTURE_STARTS | 900 | 16 | 0 |
| STRUCTURE_REFERENCES、BIOMES | 各 196 | 各 16 | 0 |
| NOISE、SURFACE、CARVERS | 各 144 | 各 16 | 0 |
| FEATURES、INITIALIZE_LIGHT | 各 100 | 各 16 | 0 |
| LIGHT、SPAWN、FULL | 各 64 | 各 16 | 0 |
| 合计 | 2116 | 176 | 0 |

按主世界、区块 X 和 Z 均在 10000 至 10003 闭区间内筛选，目标区每阶段均有 16 个不同坐标。外围事件与目标事件混算会改变阶段权重。重载没有生成事件，不能由此判断加载没有成本。强加载没有玩家追踪和真实客户端，不能外推跑图体验。

## 目标区块的阶段历时

每个状态 16 条记录，单位为毫秒。取 JFR duration，按坐标过滤后排序，中位数取中间两项均值。这里展示采样粒度，未做固定种子、多轮预热或第三方对照。各阶段可能重叠，不能相加得到一个区块的交付时间。

| 状态 | 最小值 | 中位数 | 最大值 |
| --- | ---: | ---: | ---: |
| STRUCTURE_STARTS | 0.007 | 0.021 | 0.101 |
| STRUCTURE_REFERENCES | 0.017 | 0.064 | 0.197 |
| BIOMES | 1.758 | 4.358 | 27.192 |
| NOISE | 17.499 | 53.531 | 120.090 |
| SURFACE | 2.805 | 3.291 | 38.981 |
| CARVERS | 0.242 | 0.570 | 5.748 |
| FEATURES | 1.654 | 3.346 | 17.364 |
| INITIALIZE_LIGHT | 0.352 | 0.415 | 1.172 |
| LIGHT | 1.233 | 2.858 | 27.608 |
| SPAWN | 0.018 | 0.053 | 0.082 |
| FULL | 0.144 | 0.220 | 22.280 |

NOISE 的历时包含异步排队和完成回调。区分实际计算与等待需要线程采样或更细的时间点。这次数据不支持判断《落幕曲》单核繁忙的原因。

原始录制在本机 `.local/servers/smoke/debug/` 下的 `server-2026-12-31-235506.jfr` 和 `server-2026-12-31-235551.jfr`。查询与停服记录在 `.local/worldgen-probe.log` 和 `.local/worldgen-reload.log`。复核方法见[分阶段 Bench](README.md)。
