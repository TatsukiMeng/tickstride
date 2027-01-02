# 一份构建测多种组合

用同一份正式 JAR 比较纯 Forge、第三方优化组合和整合包。只做一次算法初筛时用 [pair](bench.md#预览初筛和补测)。已有进程目录可[直接导出](../export.md)。

## 预览启动次数

在仓库根目录执行。清单中的文件路径也从仓库根目录解析。

```sh
mkdir -p .local
cp scenarios/worldgen/matrix.example.json .local/matrix.json
./dev benchmark suite worldgen matrix plan .local/matrix.json
./dev benchmark suite worldgen matrix plan .local/matrix.json --only timing
```

[示例](matrix.example.json)只用纯 Forge。默认三对，按 AB、BA、AB 串行运行。组件查询启动六次，另启动一次准备共用出生区。整批纯计时六次，阶段录制另六次。预览合计 19 次，不构建也不开服。

## 编辑本机清单

- `machineId` 用公开别名。机器型号和资源限制由进程采集，补录字段见[导出](../export.md)。`seed` 用十进制字符串。每组共用种子和世界类型。日期默认取创建队列当天的 UTC 日期。
- 每个数据集有独立的 `id`、`title` 和研究记录路径 `source`。`rows` 中每行是一种上游组合。`mods` 列出附加 JAR，包括依赖。`config` 指向单个配置文件。`optimizers` 填官网显示名。
- `generation` 的 A 保留原组合，B 加装 Tickstride。`sites: true` 选择[四个定点](queries.md#选区依据)，省略时用常规四区。`recording` 列出[诊断项](bench.md#单轮计时与诊断)，空数组只录基本阶段，删掉该字段只做计时。
- `queries` 的两侧安装同一份 Tickstride，A 关闭待测项，B 默认开启。`component` 可选 `columns`、`biomes`、`blocks`，省略时测三组。两侧从同一出生区的独立副本启动。
- 整合包单独建数据集，填 `"pack": {"id":"closing-song","title":"落幕曲","version":"1.6.8"}`。使用对应的[本机副本](../../docs/specs/testing/0001-modpack-instance.md)，包内自带的 JAR 不再写进 `mods`。

例如在整批数据集的 `rows` 中追加一组。

```json
{
  "id": "modernfix",
  "label": "ModernFix",
  "optimizers": ["ModernFix"],
  "mods": [".local/mods/modernfix.jar"]
}
```

启动时默认构建一次工作区的正式模组和探针。若要用指定构建，在清单顶层加 `build`。以下是字段示例，提交号应对应所选正式 JAR。

```json
{
  "build": {
    "revision": "b5be468",
    "jar": ".local/builds/b5be468/tickstride.jar",
    "probe": ".local/builds/b5be468/tickstride-tests-srg.jar"
  }
}
```

## 启动和恢复

先按[开发指南](../../docs/development.md#正式-jar-冒烟测试)准备独立 Forge。下面第一条会启动测量，只做整批纯计时。把输出的队列目录赋给 `RUN`。

```sh
./dev benchmark suite worldgen matrix run .local/matrix.json --only timing
./dev benchmark suite worldgen matrix status "$RUN" --paths
```

`status` 中的均值按 A / B 排列，`--paths` 列出每个完整对的原始目录。需要定位来源时才继续下面相应的一条。去掉 `--only` 会执行清单内全部剩余任务。Mac 使用电池时，明确允许本次运行才在 `run` 或 `resume` 后追加 `--allow-battery`。授权不写入队列。

```sh
./dev benchmark suite worldgen matrix resume "$RUN" --only queries
./dev benchmark suite worldgen matrix resume "$RUN" --only recording
```

`matrix.json` 保存任务、冻结输入路径和每对报告目录。中断后先查 `status` 和失败进程的 `console.log`。`resume` 会沿用 `inputs/` 内的构建、探针、上游和配置，重做中断的那一对。要换输入就新建清单。已完成的任务不会再启动。

## 取出结果

每个数据集的任务全部完成后，命令写出 `<数据集 ID>.export.json`。需要从进度记录重新生成这些本机清单时执行下面的命令。

```sh
./dev benchmark suite worldgen matrix export "$RUN"
```

清单里的 `pairs` 每项按 A、B 排列，`order` 记录实际启动顺序，`recording.pairs` 指向单独的诊断进程。每个进程的原始报告、快照和日志保留在队列里。按[导出与发布](../export.md)核对后同步官网。
