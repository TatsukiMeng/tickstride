# 维护 Tickstride 官网

先读[根目录约定](../../AGENTS.md)和[站点指南](README.md)。所有 `./dev` 命令从仓库根目录执行。站点的读者是服主和玩家，内容包括安装、配置、性能实测和整合包记录。

## 找到改动来源

| 任务 | 改哪里 | 核对什么 |
| --- | --- | --- |
| 安装、兼容和使用说明 | [guide](content/docs/guide/) | 目标版本、实际启动参数、操作后的结果 |
| 配置项与版本差异 | [targets.json](content/targets.json)、[config](content/docs/config/) | 从目标实现核对键、默认值、启用条件、生效时机。用 `builds` 和 `overrides` 表达差异 |
| 新增实测、模组组合或测试机 | [复核与导出](../../scenarios/export.md)、[公开数据](../../scenarios/worldgen/results/) | 数据集与组合 ID、正式 JAR、对照方向、独立进程数、测试环境 |
| 新组件、阶段或局部负载 | [worldgen.json](content/worldgen.json)、[查询目录](../../scenarios/worldgen/queries.json) | 关联研究依据、阶段 ID 和实际工作量，组件与整批分别展示 |
| 首页、README 与研究表 | [home.json](content/home.json)、[生成入口](scripts/generate.ts) | `featured` 选整批数据和组合，`queries` 选局部数据，`regions` 选分区参考行。改源文件后运行 `./dev site readme` |
| 图表、筛选、下载或路由 | [功能目录](src/features/)、[路由](src/routes/)、[共用统计](../../tools/results/) | 页面、深链、下载表和 README 读数一致 |

配置示例使用 `<ConfigExample option="worldgen.columns" />`，正文引用实测使用 `<BenchResult set="forge-sites-b5be468" row="mf-fc-c2me" />`。文章按游戏版本、Loader 和构建生成。改动后切换到缺少该选项的旧构建，检查搜索、复制参数和相关链接。

## 数据与文字

- 改文案、布局和图表时复用公开 JSON。要补一项指标，先看[已有报告](../../scenarios/analysis.md)，采集与离线解析入口放回仓库。建站和发布都不启动游戏。
- 官网从 `scenarios/<模块>/results/` 读取逐轮时间和样本。统计在 [metrics.ts](../../tools/results/metrics.ts) 与 [stats.ts](../../tools/results/stats.ts)，生成下载文件看 [catalog.ts](../../tools/results/catalog.ts)。TSX、MDX 和生成标记内不手填成绩。缺测留空，保留真实零值和变慢轮次。
- 解释结果时同时看绝对时间、逐对方向、测区工作量和上游组合。用纯计时讲总耗时，用独立录制定位阶段，用局部负载说明组件。用具体场景解释差异。硬件实测与型号参考分开。
- 标题直接写对象，如「地下密室的结构选址」。正文先说能观察到的结果，再交代影响它的条件。配置说明写清在哪里改、何时生效、如何恢复。术语第一次出现时解释它影响的操作。删掉通篇设问、口号、拟人化套话和无关免责声明。

## 代码组织

- 按功能再按 MVVM 分层。`model/` 管数据转换、筛选和计算，`viewmodel/` 管查询、路由状态和交互，`view/` 管布局、组件与事件绑定。路由文件解析参数、加载数据并挂载页面。跨功能复用放 [shared](src/shared/)。参考[组合筛选](src/features/bench/viewmodel/use-filter-panel.ts)。
- 先查 [shadcn 组件](src/components/ui/)。菜单用 Dropdown Menu，选值用 [Choice](src/shared/view/choice.tsx)，详情用 Collapsible。布局、间距、响应式和交互状态用 Tailwind。图表纹理、地层和文章排版的专用规则放组件旁的 `*.module.css`。全局 CSS 只放主题、字体和基础样式。
- 视觉元素跟随模块内容。地图、图例和图表要能对应测区与指标，保留数值和单位。按需加载明细、环境、模组表和图表。静态文件通过 [asset](src/shared/model/url.ts) 处理 Pages 前缀，分享链接保留构建、筛选、行和区域。
- `.generated/`、`dist/`、`.tanstack/` 与 `src/routeTree.gen.ts` 由工具生成。测试和页面只依赖仓库内的公开输入。

## 验证与发布

1. 更新实测、精选、参数或研究表后运行 `./dev site readme`，检查根 README 与相关 Markdown 的差异。确认页面没有把其他机器、构建或区域的结果合并。
2. 执行 `SITE_BASE=/tickstride/ ./dev site check`。统计变更补 [results 测试](../../tools/results/results.test.ts)，交互与路由补[站点测试](tests/)。修改工具链时也执行 `./dev check`。
3. 交互变更用相同前缀的 `./dev site preview` 检查窄屏和桌面、键盘操作、刷新深链与下载。按[浏览器验收](README.md#在浏览器验收)选受影响的路径。
4. 需要部署时，合并本批修改后按 [Pages 发布步骤](README.md#发布到-github-pages)手动发布一次。核对运行的提交、线上深链和下载数据。
