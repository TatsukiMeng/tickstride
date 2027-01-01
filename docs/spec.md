# 用 Lorelum 写行为约定

使用 Lorelum 的 product-first-spec Pack。行为是评审单位，一项变化用一份行为说明。保持契约的 Bug 修复、重排和措辞调整不必另写说明。

1. **实际行为** 沿一条真实调用链核对入口、可见结果、持久状态和测试。列出必须保留的行为。
2. **需求** 写清谁会遇到什么问题，什么结果才有用。性能优化应说明受影响的工作负载、衡量收益的指标和需要保持的游戏行为。
3. **方案** 给出输入、确切输出或状态变化。写清默认值、线程和生命周期。覆盖一到三个真实失败场景，说明可见结果、保留的数据和恢复操作。
4. **暂缓事项** 记录明确留后的工作和重新考虑它需要的证据。
5. **验收** 在最接近真实使用的可达环境验证正常路径、失败和恢复。性能结论附基线及可复现条件。

临时行为说明可写在 PR 或对话中。跨次迭代的行为说明收录到 [Spec 目录](specs/README.md)。交付时同步长期文档，避免维护两份相同契约。CLI 用法以根目录 dev 为准，构建依赖看各目标的 Gradle 文件，兼容性看实际验证记录。

性能优化的 Spec 引用[模块流程、阶段对照与兼容判断](research/modules/README.md#开发前先还原流程)，说明选定组件、行为边界和验收条件。替换上游时写明谁停用原实现、何时生效及如何恢复。

## 归档和编号

运行 `./dev spec <领域> <主题> "<标题>"` 创建说明。例如：

```sh
./dev spec profiling allocation-sampling "对象分配采样"
```

命令只读取指定领域下的文件名，自动取下一个编号，生成带标题和五个小节的 Markdown。每个领域从 `0001` 独立递增。文件按 `docs/specs/<领域>/<编号>-<主题>.md` 保存，领域和主题用小写英文，单词间用短横线。

引用时写领域和编号，例如 [profiling/0001](specs/profiling/0001-jfr-benchmark.md) 和 [testing/0001](specs/testing/0001-modpack-instance.md)。修订同一行为沿用原文件，跨版本或 Loader 的差异写在正文。新增领域时在[目录](specs/README.md)补一个入口。

## 防护也需要依据

描述失败场景不等于要求增加拦截。若现有错误已经清楚且不会损坏数据，沿用它。只有[工程规范](engineering.md)中的证据支持改变行为时，才把额外校验、重试或恢复写进方案。

## 按需查阅 Lorelum

需要判断改动规模时读取第一条实践，确定交付验证范围时读取第二条。两条命令分别执行。

```sh
lore get product-first-spec.planning.decide-spec-and-product-plan-gate
lore get product-first-spec.closure.verify-on-the-real-supported-user-path
```

## 示例

在独立开发服控制台输入 `tickstride version`，应显示 `Tickstride <构建版本>`。查询只读，不加载区块。元数据版本必须与最终 JAR 一致。若开发服出现 `0.0NONE`，先检查 processResources 生成的 mods.toml，再重启验证。
