# 用 Lorelum 写行为约定

使用 Lorelum 的 product-first-spec Pack。行为是评审单位，一项变化用一份 Behavior Brief。保持契约的 Bug 修复、重排和措辞调整不必写 Brief。

1. **Observed** 沿一条真实调用链核对入口、可见结果、持久状态和测试。列出必须保留的行为。
2. **Required** 写清谁会遇到什么问题，什么结果才有用。性能优化应说明受影响的工作负载、衡量收益的指标和需要保持的游戏行为。
3. **Proposed** 给出输入、确切输出或状态变化。写清默认值、线程和生命周期。覆盖一到三个真实失败场景，说明可见结果、保留的数据和恢复操作。
4. **Deferred** 记录明确留后的工作和重新考虑它需要的证据。
5. **验收** 在最接近真实使用的可达环境验证正常路径、失败和恢复。性能结论附基线及可复现条件。

临时 Brief 可写在 PR 或对话中。跨次迭代需要落盘时使用单个 `docs/specs/<主题>.md`。交付时同步长期文档，避免维护两份相同契约。CLI 用法以根目录 dev 为准，构建依赖看各目标的 Gradle 文件，兼容性看实际验证记录。

## 防护也需要依据

描述失败场景不等于要求增加拦截。若现有错误已经清楚且不会损坏数据，沿用它。只有[工程规范](engineering.md)中的证据支持改变行为时，才把额外校验、重试或恢复写进 Proposed。

## 按需查阅 Lorelum

需要判断改动规模时读取第一条实践，确定交付验证范围时读取第二条。两条命令分别执行。

```sh
lore get product-first-spec.planning.decide-spec-and-product-plan-gate
lore get product-first-spec.closure.verify-on-the-real-supported-user-path
```

## 示例

在独立开发服控制台输入 `tickstride version`，应显示 `Tickstride <构建版本>`。查询只读，不加载区块。元数据版本必须与最终 JAR 一致。若开发服出现 `0.0NONE`，先检查 processResources 生成的 mods.toml，再重启验证。
