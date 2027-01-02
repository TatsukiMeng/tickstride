# 从本机报告导出实测

在 `.local/` 写测试清单。`./dev benchmark export .local/example.json` 只读取列出的报告，输出 `scenarios/<模块>/results/<场景>/<数据集 ID>.json`。阶段录制用 JDK 17 读取 JFR。导入和建站都不启动游戏。

## 清单示例

以下为三轮独立进程的世界生成对照。将 `pairs` 中的路径换成实际报告目录，按测试记录填写日期、产物提交和已验证的行为。下例的原组合没有安装 Tickstride，另一侧加载构建 `b5be468`。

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
    "verification": ["已加载", "保存"]
  }]
}
```

- `artifacts` 的两项按对照、实验排列，没装正式模组填 `null`。`builds` 把产物提交指向当次构建的 JAR，文件名与实例中的模组一致。导入逐份比对已安装的 JAR，同时核对各进程的采样探针。`toolRevision` 记录采集工具所在的提交。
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

分区根据区块坐标归入所在区域，含中心区块周围的生成依赖。相同阶段内同时运行的任务合并时间区间。带选址追踪的 `columns.tsv` 记录每次查询的类型和方块坐标，导入时按最近的区域起点统计高度和整列请求，另算整列坐标去重数。开启 `--detail` 后，按区块记录 `StructureStart.placeInChunk` 的调用次数和覆盖时间。这部分计入装饰阶段。

## 异常与发布

启动超时、保存失败、计时中断或混用构建时，排除受影响的整对，保留本机日志。正常完成的快慢轮次一并发布。

同一数据集里未完成的组合单独写入 `failures`。每项保留 `id`、`label`、`optimizers`、`environmentId`、触发条件 `trigger` 和处理方式 `resolution`。筛选结果把它们列在计时表下方。

导入程序逐项核对输入、游戏版本、模组、机器和资源限制。两侧堆大小、坐标、测量方式等不一致时，按报错拆分记录。同一场景更换机器或测试版本时，新建数据集 ID，保留原链接。发布前核对 JSON 里的组合、开关、验证结果和来源。清单、本机报告和第三方文件保留在 `.local/`。
