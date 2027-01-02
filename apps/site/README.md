# Tickstride 官网

官网包含安装指南、配置参考、性能实测和整合包记录。维护前先读[站点 AGENTS](AGENTS.md)。所有命令在仓库根目录执行。使用 [package.json](../../package.json) 指定的 Bun，以及支持 Fumadocs MDX 的 Node.js（22.x 从 22.15 起，更新分支从 23.5 起）。建站只读取仓库里的公开数据。

```sh
bun install --frozen-lockfile
./dev site dev
```

| 命令 | 用途 |
| --- | --- |
| `./dev site dev` | 启动 Vite。修改页面、文章、配置或实测后，在浏览器查看结果 |
| `./dev site readme` | 更新[项目首页](../../README.md)的实测与开关表，以及[定点对照](../../scenarios/worldgen/queries-results.md)和[组件查询](../../scenarios/worldgen/queries.md)的计时、阶段与选区表 |
| `./dev site check` | 检查引用、README 同步、格式、类型、测试与预渲染结果 |
| `./dev site build` | 构建静态页面，发布文件位于 `apps/site/dist/client/` |
| `./dev site preview` | 在本机预览上一次构建的静态文件 |

验证子目录时，构建和预览用同一前缀。

```sh
SITE_BASE=/tickstride/ ./dev site build
SITE_BASE=/tickstride/ ./dev site preview
```

## 前端目录

先按功能找 `src/features/` 下的目录。首页在 `home`，导航与构建选择在 `navigation`，使用指南、配置和搜索在 `docs`，通用实测在 `bench`，地形插图与查询在 `worldgen`，整合包在 `packs`。各功能按 MVVM 分层。

| 层 | 放什么 | 改组合筛选时看这里 |
| --- | --- | --- |
| Model | 数据加载、匹配、排序、计算 | [筛选条件与计数](src/features/bench/model/filters.ts) |
| ViewModel | 页面状态、交互和请求，向视图提供数据与操作 | [草稿与提交](src/features/bench/viewmodel/use-filter-panel.ts) |
| View | 组件、布局和交互入口 | [筛选面板](src/features/bench/view/combinations/filter-panel.tsx) |

路由文件只接收参数、加载输入、处理找不到的资源并挂载页面。跨功能共用的类型、URL、请求与排版按相同层次放在 [shared](src/shared/)。实测的统计口径由 [tools/results](../../tools/results/) 提供，README、图表和 CSV 共用。

优先从 [shadcn 组件](src/components/ui/) 组合界面。构建切换和下载菜单用 Dropdown Menu。选值用 [Choice](src/shared/view/choice.tsx) 包装的 Select。展开详情用 Collapsible。布局和状态用 Tailwind，地层标注、图表纹理和文章排版用组件旁的 `*.module.css`。[全局样式](src/styles/site.css) 仅放字体、主题、Tailwind 入口和基础元素。

## 发布到 GitHub Pages

[官网](https://tatsukimeng.github.io/tickstride/) 的公开地址和精选记录由 [home.json](content/home.json) 指定。更新数据或页面后，先用 `SITE_BASE=/tickstride/ ./dev site check` 核对项目路径。推送到主分支后，运行 [发布官网](../../.github/workflows/pages.yml)。

```sh
git ls-remote origin refs/heads/main
gh workflow run pages.yml --ref main
gh run list --workflow pages.yml --branch main --limit 3 --json databaseId,headSha,status,conclusion
gh run watch "$RUN_ID" --exit-status
```

`RUN_ID` 取本次触发且 `headSha` 与目标提交一致的 `databaseId`。同一批修改只派发一次。发布任务读取 Pages 的路径前缀，校验并预渲染网站，只上传 `apps/site/dist/client/`。日常推送不触发部署。发布后从 README 点开组合和配置链接，刷新页面，下载逐轮 CSV 并核对读数。

## 写指南和配置

[版本目录](content/targets.json)的首项是默认构建。按游戏版本、加载器和构建号生成独立文档与搜索索引。`options` 对应游戏实际读取的配置，`download` 指向该版本发布的文件。没有下载地址时，安装页给出源码与构建命令。

- 在 [guide](content/docs/guide/) 写 Markdown。需要可复制的命令、配置或实测时使用 MDX，参照[安装](content/docs/guide/install.mdx)和[模组兼容](content/docs/guide/compatibility.mdx)。
- 在 [config](content/docs/config/) 按模块添加选项。沿用[结构选址](content/docs/config/worldgen/columns.mdx)的文件头，核对配置键、默认值、生效条件和对应的加载逻辑。`aliases` 包含常用简称和旧名。选项按构建变化时，在 `overrides` 中按构建号覆盖差异。`builds` 可限定文章适用的构建。
- 标题写对象，操作写位置、动作和结果。正文写给服主。代码分支、采样和推导过程链接到[模块研究](../../docs/research/modules/README.md)。

```mdx
<ConfigExample option="worldgen.columns" />

<BenchResult set="forge-sites-b5be468" row="mf-fc-c2me" />
```

组件只引用 ID。复制按钮、参数示例和 README 共用同一项配置。切换版本时，功能缺失页会列出可用构建，文档缺失页单独提示。

## 添加实测

1. 从[现有报告](../../scenarios/analysis.md)或[多组合清单](../../scenarios/worldgen/matrix.md)取数。按[离线复核与导出](../../scenarios/export.md)生成正式构建的 JSON。世界生成整批耗时取自纯计时，阶段录制另放在组合的 `recording`。换测试机、整合包版本、资源限制或区域时新增数据集。
2. 在 [worldgen.json](content/worldgen.json) 关联组件、阶段与局部测试。新查询在[查询目录](../../scenarios/worldgen/queries.json)记录稳定 ID、每次操作和输入数量。相同任务的新组合直接补数据。
3. [home.json](content/home.json) 的 `featured` 选择首页与 README 的组合，`queries` 指向组件实测，`regions` 从精选中选出用于分区、选址和放置表的数据集与行。发布整批结果时写明选区依据和工作量。按原包查询次数解释区域差异，保留全部有效组合和各轮结果。
4. 更新精选、配置、定点或查询数表时运行 `./dev site readme`。再用 `SITE_BASE=/tickstride/ ./dev site check` 核对链接、计算和下载文件。

[数据目录生成器](../../tools/results/catalog.ts)按数据集生成摘要，每行生成独立明细和 CSV。整合包清单按包版本复用。测试机快照与[硬件参考](../../scenarios/hardware/)分开保存。页面在用户打开相应内容时读取明细、硬件资料和分布图。站点输出和文件路由表由构建生成，提交源文件即可。

## 在浏览器验收

- 从安装页搜索 `-Dtickstride.worldgen.columns=false`，核对复制结果。切换到缺少某项功能的构建，确认旧参数消失。
- 在世界生成中筛选模组、固定两行。进入一个组合，切换中心就绪和全部生成，选择某区后复制链接，在新窗口核对读数。
- 查看组件页的局部负载和整批对照。在整合包页确认切换计时终点后，作对照的两个区域保持不变。展开测试环境，再展开同型号参考，检查请求列表。切换计时终点时复用同一份明细。
- 检查手机宽度、键盘操作和无脚本正文。测试延迟与请求失败时，保留组合摘要和重试入口。

交互与数据口径见[官网 Spec](../../docs/specs/site/0001-project-site.md)。
