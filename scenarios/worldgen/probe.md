# Forge 1.20.1 生成事件采样验证

首次强加载 4×4 个区块，JFR 记录了 2,116 条生成事件。其中 176 条来自目标区块，1,940 条来自外围区块。

## 事件分布

按主世界区块坐标筛选，目标区的 X、Z 均为 10000 至 10003，含两端。

| 生成事件 | 首次生成（全部） | 首次生成（目标区） | 重载（全部） |
| --- | ---: | ---: | ---: |
| STRUCTURE_STARTS | 900 | 16 | 0 |
| STRUCTURE_REFERENCES、BIOMES | 各 196 | 各 16 | 0 |
| NOISE、SURFACE、CARVERS | 各 144 | 各 16 | 0 |
| FEATURES、INITIALIZE_LIGHT | 各 100 | 各 16 | 0 |
| LIGHT、SPAWN、FULL | 各 64 | 各 16 | 0 |
| 合计 | 2116 | 176 | 0 |

## 目标区块的阶段历时

每阶段 16 个坐标，取 JFR `duration`，单位为毫秒。中位数取排序后第 8、9 项的均值。NOISE 包含后台排队、填充计算和完成回调。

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

## 复现步骤

2026-12-31，macOS ARM64，Temurin 17.0.21.1，Forge 47.4.32 独立冒烟服，仅加载 Tickstride 0.1.0-SNAPSHOT。默认主世界，随机种子，视距和模拟距离均为 4。

在新世界用方块坐标指定未生成区域。

```text
jfr start
forceload add 160000 160000 160063 160063
```

加载后抽查两个对角位置，确认均回显游戏时间，再结束录制。

```text
execute if loaded 160000 80 160000 run time query gametime
execute if loaded 160063 80 160063 run time query gametime
jfr stop
forceload remove 160000 160000 160063 160063
save-all flush
stop
```

重启同一存档，重复录制。第二轮移除强加载后直接执行 `stop`。两轮均收到两次时间回显和保存完成日志。

原始录制在本机 `.local/servers/smoke/debug/` 下的 `server-2026-12-31-235506.jfr` 和 `server-2026-12-31-235551.jfr`。查询与停服记录在 `.local/worldgen-probe.log` 和 `.local/worldgen-reload.log`。复核方法见[分阶段 Bench](README.md)。
