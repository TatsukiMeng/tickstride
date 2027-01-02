# 从本机报告同步到官网

从仓库根目录运行。已有公开 JSON 只改文案或页面时，直接跳到[同步站点](#同步站点)。正式世界生成数据来自[多组合队列](worldgen/matrix.md)的 `*.export.json`，或按[下方示例](#清单示例)整理的本机清单。

## 先复核，再导出

```sh
./dev benchmark suite worldgen audit "$MANIFEST"
./dev benchmark export --from-audit "$AUDIT"
```

`MANIFEST` 是一份本机清单，`AUDIT` 是第一条输出的 `.local/reports/worldgen-audit-*/` 目录。两条都可在后面追加同类输入。第一条不改公开记录。第二条复用复核结果，检查公开轮数并写入 `scenarios/<模块>/results/<场景>/<数据集 ID>.json`。

| 复核目录里的文件 | 用途 |
| --- | --- |
| `report.md` | 每组 A、B 均值、耗时变化和 B 更快的轮数。解释方法见[实测分析](analysis.md) |
| `evidence.json` | `records` 按组合、测量方式、对数和 A/B 列出进程目录、实际应用的组件和生成线程数。`snapshots` 指向逐对差异。`reloads` 指向重进对照 |
| `dataset.json` | 这次复核得到的公开数据，含逐轮时间、测区、上游模组和测试机信息 |

需要一次完成时运行 `./dev benchmark export "$MANIFEST"`。正式模组的世界生成和组件数据自动走同一套复核。修改清单或换了输入后，从清单重新导出。空服和实验算法用各自的清单导入。

### 复核项目

- **进程与构建**核对实际加载清单、正式 JAR 和组内探针。通过 `logs/debug.log` 核对各组 Mixin 是否按配置应用，包括 C2ME 的编译树适配。用 `console.log` 确认采样完成、保存及区块错误。具体方法命中次数查单独的诊断录制。
- **场景与环境**核对种子、世界类型、测区、堆、机器、资源限制、电源条件和上游模组。计时期间混入阶段录制、额外探针或测试算法时，按报错找到该对进程。
- **组件**逐项比对每批操作数与 `results` 返回值汇总。结果不同时先用相应 GameTest 查调用语义。
- **阶段**逐对比较群系、结构和要求采集的地形字段。区分缺测与零差异。装饰产生的最终方块差异单列，已知随机波动不补测。
- **重进**需要公开这项结论时，在组合行填写 `reopen`，值为该行 B 侧某轮的[重进副本目录](worldgen/bench.md#检查保存和重进)。复核工具核对来源、正式 JAR、探针移除、版本、抽查与保存记录。

正式世界生成的验证项从上述结果生成。复核失败时看错误对应的报告目录。清单写错就改本机清单，已有完整对照时直接复用。

## 清单示例

在 `.local/` 下保存清单，文件路径以仓库根目录为准。阶段录制由 JDK 17 离线读取。

以下为三轮独立进程的世界生成对照。将 `pairs` 中的路径换成实际报告目录，按测试记录填写日期和产物提交。下例的原组合没有安装 Tickstride，另一侧加载构建 `b5be468`。

```json
{
  "id": "example-forge-sites",
  "module": "worldgen",
  "scenario": "sites",
  "kind": "generation",
  "title": "定点生成",
  "date": "2027-01-02",
  "machineId": "m4-01",
  "cpuId": "apple-m4",
  "artifactType": "mod",
  "implementation": "Java",
  "artifacts": [null, "b5be468"],
  "builds": {
    "b5be468": "targets/1.20.1/forge/build/pack/tickstride.jar"
  },
  "comparison": ["加装前", "加装 Tickstride 后"],
  "method": "相同种子和区域，交替启动原组合和加装 Tickstride 的服务端。",
  "selection": "固定四处区块坐标，所有组合沿用同一路线。",
  "source": "scenarios/worldgen/queries-results.md",
  "rows": [{
    "id": "forge",
    "label": "纯 Forge",
    "optimizers": [],
    "pairs": [
      [".local/reports/worldgen-A1", ".local/reports/worldgen-B1"],
      [".local/reports/worldgen-A2", ".local/reports/worldgen-B2"],
      [".local/reports/worldgen-A3", ".local/reports/worldgen-B3"]
    ],
    "order": ["AB", "BA", "AB"],
    "verification": []
  }]
}
```

- `artifacts` 的两项按对照、实验排列，没装正式模组填 `null`。`builds` 把产物提交指向当次构建的 JAR，文件名与实例中的模组一致。导入逐份比对已安装的 JAR，同时核对各进程的采样探针。顶层的 `probe` 可指向冻结的测试 JAR，用于核对指定构建。`toolRevision` 记录采集工具所在的提交。
- 每行选择 `pairs`、`queue` 或 `idle` 之一。`pairs` 每项是一对目录，只有单侧数据用 `[null, "目录"]`。`order` 记录实际顺序，例如 `["AB", "BA", "AB"]`。`queue` 填配对队列目录，只取完整配对。`idle` 填空服对照根目录。
- 每侧至少三个独立进程，目录不能重复。确实难以重测的单轮实验在所在行填写 `singleRunReason`，说明复测困难的原因。统计和初筛见[公开实测](README.md#公开实测)。
- `kind` 取 `generation`、`queries` 或 `idle`。局部查询的工作量与稳定 ID 见[查询目录](worldgen/queries.json)。两边都安装同一版本时，`changes` 列出本次切换的键，如 `["worldgen.columns", "worldgen.biomes", "worldgen.blocks"]`。
- 整合包填写 `pack` 的 `id`、`title` 和 `version`。`areaNames` 按录制顺序标注已核实的区域名。`optimizers` 用显示名称列出原有的优化模组，依赖与注册 ID 从游戏报告读取。
- `machineId` 用公开别名。`hardware` 可以补填采集工具没读到的硬件信息，字段见 [Environment](../tools/results/model.ts)。厂商规格、第三方报告按型号放在 [hardware](hardware/)，与实测快照分开。

## 单独录制阶段

世界生成的总耗时和各区域耗时取自 `pair` 或 `--timing`。要展示阶段耗时，在对应行加上 `recording`，列出另行录制的报告。以下字段与该行的 `queue` 或 `pairs` 并列。

```json
{
  "recording": {
    "method": "记录区块阶段和后台任务，停表后核对地形快照。",
    "pairs": [
      [".local/reports/worldgen-RA1", ".local/reports/worldgen-RB1"],
      [".local/reports/worldgen-RA2", ".local/reports/worldgen-RB2"],
      [".local/reports/worldgen-RA3", ".local/reports/worldgen-RB3"]
    ],
    "order": ["BA", "AB", "BA"]
  }
}
```

阶段录制单独配对、检查探针、统计样本数，沿用计时的机器、资源限制、堆设置、电源条件、正式 JAR 和上游组合。该组只导出阶段指标，逐轮 CSV 用「测量方式」区分两组。原始 JFR 和快照留在本机。测试模组独有的优化在相应[组件研究](../docs/research/modules/README.md)记录。

分区根据区块坐标归入所在区域，含中心区块周围的生成依赖。相同阶段内同时运行的任务合并时间区间。`--trace-queries` 在 JFR 中记录每次查询的类型和方块坐标。导入时按最近的区域起点统计高度和整列请求，另算整列坐标及 4×4 水平单元的去重数。旧采集的 `columns.tsv` 沿用相同算法。开启 `--detail` 后，按区块记录 `StructureStart.placeInChunk` 的调用次数和覆盖时间。这部分计入装饰阶段。

## 处理异常

启动超时、保存失败、计时中断或混用构建时，排除受影响的整对，保留本机日志。正常完成的快慢轮次一并发布。

同一数据集里未完成的组合单独写入 `failures`。每项保留 `id`、`label`、`optimizers`、`environmentId`、触发条件 `trigger` 和处理方式 `resolution`。筛选结果把它们列在计时表下方。

导入程序逐项核对输入、游戏版本、模组、机器和资源限制。两侧堆大小、坐标、测量方式等不一致时，按报错拆分记录。同一场景更换机器或测试版本时，新建数据集 ID，保留原链接。发布前核对 JSON 里的组合、开关、验证结果和来源。清单、本机报告和第三方文件保留在 `.local/`。

## 同步站点

1. 查看公开 JSON 的 diff。核对正式构建、样本数、对照方向、工作量与硬件。保留变慢的组。只提交公开字段，本机清单、原始日志、JFR、存档和第三方 JAR 留在 `.local/`。
2. 新查询在[查询目录](worldgen/queries.json)添加 ID 和输入规模，再更新[组件关联](../apps/site/content/worldgen.json)。[首页配置](../apps/site/content/home.json)中的 `featured` 指定整批数据集与组合，`queries` 指定组件数据集，`regions` 指定研究表使用的分区样本。文档引用用数据集 ID 和行 ID。
3. 运行下方命令，核对根 README、研究表格和官网使用同一批数据。页面工作入口见[官网 AGENTS](../apps/site/AGENTS.md)。需要发布时按[Pages 流程](../apps/site/README.md#发布到-github-pages)核对远端提交与线上下载数据。

```sh
./dev site readme
SITE_BASE=/tickstride/ ./dev site check
git diff -- README.md scenarios/ apps/site/content/
```
