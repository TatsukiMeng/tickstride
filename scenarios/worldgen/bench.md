# 世界生成实验怎么选

[测量约定](../../docs/specs/profiling/0004-worldgen-bench.md) · [固定区域](scheduler/README.md) · [模块流程](../../docs/research/modules/worldgen/README.md)

先说清准备根据结果做什么决定。改公式时用同一份输入核对。准备保留候选时，才按相同的种子与实际模组组合做整批对照。涉及第三方时按[组件归属](../../docs/research/modules/README.md#怎样测出一个组件的价值)选择需要比较的两组。

## 单轮计时与诊断

```sh
./dev benchmark suite worldgen --timing --mode surface --sky
./dev benchmark suite worldgen --detail --mode surface --sky
./dev benchmark suite worldgen --verify-noise
./dev benchmark suite worldgen --verify-noise --reference "$REF" --mode surface --sky
```

第三条输出的目录作为第四条的 REF。实验均使用本机独立实例，首次安装见[开发指南](../../docs/development.md#gametest-与-mixin)。Mac 使用电池时不启动新实验。

| 要查什么 | 选择 | 每轮保留 |
| --- | --- | --- |
| 四批目标可 Tick 与外围 FULL 各要多久 | `--timing` | worldgen.json、environment.json、cost.json、report.md 和正常保存的世界 |
| 哪个阶段在等待或执行 | 省略 `--timing` | 额外保留 generation.jfr 和 144 个区块快照 |
| 装饰、矿脉、插值内部成本 | `--detail` | 在诊断轮加细分事件 |
| 改动首次影响哪个阶段 | `--verify-noise`、`--verify-surface`、`--verify-carvers` | 目标区块快照中包含指定边界及后续核对需要的字段 |
| 随机输入或数值是否等价 | 对应算法加 `--audit` | 重放次数与命中结果，含水层单独用 `--aquifer check` |

预热和测量使用同一候选。worldgen.json 的 warmupNs 单列首批时间，readyNs 和 batchNs 分别记录后四批。地表派发用 warmupSurface、measuredSurface 核对。按整个进程统计的梯度、矿脉和放置核对包含出生区与预热。cost.json 用毫秒记录启动到就绪、停止和单轮总时间，总时间含实例准备与报告生成。诊断轮和计时轮各自比较。

## 整合包专项验证

```sh
./dev benchmark suite worldgen --pack closing-song --verify-noise
```

显式选择 [本机测试副本](../../docs/specs/testing/0001-modpack-instance.md)。从 run.sh 取得 Forge 参数文件，复用已安装的依赖和 EULA。新实验只复制 mods、config、defaultconfigs、kubejs、tacz、tlm_custom_pack、local 中存在的目录，使用独立世界及端口，堆 1–9 GiB，困难难度，允许飞行。涉及额外资源目录的包先核对来源。[远距装饰访问](../../docs/research/modules/worldgen/features/scheduling.md#整合包反例)可能让邻区的写入改变结果，包内保留原装饰调度。
