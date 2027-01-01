# 拆分噪声填充和核对写入

[填充流程](../../../docs/research/modules/worldgen/noise/README.md) · [九点水位上界](../aquifer/README.md) · [固定区域](../scheduler/README.md)

```sh
./dev benchmark suite worldgen --detail
./dev benchmark suite worldgen --verify-noise
REF=.local/reports/worldgen-xxxxxx
./dev benchmark suite worldgen --verify-noise --reference "$REF" --aquifer air
./dev benchmark suite worldgen --reference "$REF" --aquifer air
```

REF 使用同种子、同注册表且带有噪声快照的基准。诊断轮在完整区块初始化插值到停止插值之间记录一次 `tickstride.Fill`。每个样本中累加所有 fillSlice 调用和 selectCellYZ 调用，余下时间包括逐点插值、材料判断和写入。原版主世界每区块 768 个单元，四批含外围 784 个区块共 602,112 次。上游接管循环后按实际命中数判读。

核对轮在地表生成入口复制 144 个目标区块。压缩 NBT 中 `noise` 是按区块节、Y、Z、X 排列的方块状态 ID，`noiseHeights` 是两张生成高度图，`noisePost` 按区块节保存流体后处理偏移及顺序。同轮包含地表和雕刻快照。单独计时关闭两项开关。

`--lazy` 按需执行逐点插值，`--edges` 复用相邻区块的边界列。叠加 `--audit` 时，分别核对读取的双精度值和命中列的全部样本。若命中数为零，查看上游是否绕过原版更新。按相同配置分别跑基线、单项和组合。

`--cells` 批量填充匹配的最终密度。加 `--audit` 逐位核对，统计执行细洞计算和带结构修正的单元。以 784 个 4×8×4 主世界区块为例，完整覆盖对应 77,070,336 个密度值。

`--gradient --audit` 核对这个进程创建的全部梯度表与采样，包含出生区和预热。表数乘以 6 KiB 是新增 double 数组的有效载荷总量。实际驻留量取决于对应噪声对象的生命周期。

`--sky` 同时启用边界列、最终密度批处理和含水层空气判定。与同样开启这三项的组合对照。原版和 Noise Boost 各从自己的填充入口读取截断层数。计量时用 `--detail` 中实际选取的单元数核对跳过方块数，原版每减少一个单元应少访问 128 个方块。

```sh
./dev benchmark suite worldgen --sky --audit --verify-noise --reference "$REF"
./dev benchmark suite worldgen --sky --verify-noise --reference "$REF"
./dev benchmark suite worldgen --edges --cells --aquifer air
./dev benchmark suite worldgen --sky
```

`--bands` 启用最终密度计算和结构高度筛选。对照加上 `--sky` 后能够缩短切片的区块数。单列实验用 `--columns`，一起启用边界列与密度批处理。`--heights` 单独缓存选址高度。核对轮保留原计算，真实命中省下的列数从去掉 `--audit` 后的独立轮次判断。

```sh
./dev benchmark suite worldgen --sky --bands --columns --heights --audit --verify-noise --reference "$REF"
./dev benchmark suite worldgen --sky --bands --columns --heights --verify-noise --reference "$REF"
```
