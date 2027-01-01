# 高空含水层判定 · 2027-01-01

[九点上界推导](../../../docs/research/modules/worldgen/aquifer/README.md) · [行为约定](../../../docs/specs/worldgen/0003-aquifer-air.md) · [实验负载](../scheduler/README.md)

## 怎么复测

Minecraft 1.20.1，Forge 47.4.32，Apple M4 10 核，32 GiB，Temurin 17.0.21.1，堆 1–4 GiB。主世界种子 20261231，首批预热，后四批共 144 个目标区块。计时轮每次重启独立 JVM，关闭逐点核对和阶段快照。M 为 ModernFix 5.29.2，N 为《落幕曲》1.6.8 中单独取出的 Noise Boost 1.2.2。

```sh
./dev benchmark suite worldgen --verify-carvers
REF=.local/reports/worldgen-xxxxxx
M=.local/ecosystem/modernfix.jar
N=.local/servers/closing-song/mods/noise_boost-1.2.2.jar
./dev benchmark suite worldgen --reference "$REF" --aquifer check --mode surface "$M"
./dev benchmark suite worldgen --reference "$REF" --aquifer air --mode surface --verify-carvers "$M"
./dev benchmark suite worldgen --reference "$REF" --mode surface "$M"
./dev benchmark suite worldgen --reference "$REF" --mode surface --aquifer air "$M"
```

纯 Forge 对照去掉 `--mode surface` 和 `"$M"`。测 Noise Boost 在命令末尾加 `"$N"`。换种子时两组都传 `--seed 42`，放大世界同时传 `--amplified`，为每种世界重建 REF。报告中的放大世界标记来自服务端实际加载的生成器。

## 怎么定位收益

每轮有 1,024 个 BIOMES 和 784 个 NOISE 事件。BIOMES 包含创建 NoiseChunk 和预取九点的成本，后台填充包含实际判定与写入，NOISE 还包含任务排队和释放等待。各列取三个独立进程的中位数。

## 怎样核对生成

`check` 在每个准备短路的位置调用原算法，按区块汇总实际返回空气的次数。单独运行 `air` 跳过这些调用，在地表和雕刻完成时分别复制整个目标区块，各比较 14,155,776 个方块位置。

| 世界与组合 | Forge 基准 | 逐点核对 | 核对次数 | 实际短路 | 地表 / 雕刻不同位置 |
| --- | --- | --- | ---: | --- | ---: |
| 默认 20261231，M + surface | nFhgHe | s7H028 | 49,953,783 | QMTnEk | 0 / 0 |
| 默认 42，Forge | GEcSml | ud5cgU | 50,059,788 | CmYbJN | 0 / 0 |

默认世界两组的群系、结构、方块实体与各自基准一致。装饰后最终方块分别有 18,748 和 5,229 处不同。按[流体重载实验](../scheduler/variation.md#27-格流体)复制 QMTnEk 并加载四个区域。先前关注的 27 处流体中，26 处在初次保存时是空气。重载后两次查询相隔 213 Tick，停服读盘时 27 处均与 1Enpm1-settle 一致。

原始记录位于本机 `.local/reports/worldgen-<后缀>/`，包括 `worldgen.json`、`generation.jfr`、`report.md` 与各区块的 NBT。重载副本后缀为 QMTnEk-settle。
