# 参与 Tickstride 开发

## 从干净检出开始

安装 JDK 17 和 [package.json](package.json) 的 `packageManager` 指定的 Bun。首次运行需要联网下载依赖。根目录的 `dev` 调用目标自带的 Gradle Wrapper，游戏和 core 使用 Java 17，ForgeGradle 的 Mavenizer 另需 JDK 25，Gradle 可通过 Foojay 获取。macOS 未设置 JAVA_HOME 时先找项目下的 `.local/jdks/17/Contents/Home`，再找系统 JDK 17。

```sh
bun install --frozen-lockfile
./dev help
./dev check
```

构建产物位于 `targets/1.20.1/forge/build/libs/`。只改纯 Java 逻辑时，用 `./dev core` 快速验证，无需加载游戏。需要进入游戏进程时，按[开发指南](docs/development.md)启动独立服务端。

只维护[官网](apps/site/README.md)时，安装 Bun 和 Node.js，运行 `bun install --frozen-lockfile` 与 `./dev site check`。

日常推送不触发远程检查。非草稿 PR 在创建、重新打开、更新提交或转为可评审时运行 CI，普通 Markdown 和 LICENSE 变更跳过，站点内容、根 README 与定点对照表参与检查。同一 PR 的新检查会取消旧检查。需要单独验证分支时，在 Actions 中手动运行 Tickstride。

涉及 Rust 或 JNI 时另按[跨平台联调](native/README.md)准备本机工具链。提交前核对实际加载的动态库架构和 Java 对照结果。

## 写代码前

做性能优化时，按[优化开发流程](docs/optimization.md)找到对应组件的已有证据和上次停止的原因。开始测量前先选[能回答问题的最小负载](scenarios/README.md)。

按[工程规范](docs/engineering.md)确定行为归属。禁止非必要的防御性代码。提出校验、重试或同步措施时，说明现有实现遗漏的具体风险和新增开销；没有净收益依据就省略。

## 一次改动怎么交付

1. 先描述能复现的问题。涉及命令或默认行为变化时，按 [Lorelum Spec](docs/spec.md) 给出一组输入和预期结果。已有说明可直接引用。
2. 根据[模块边界](docs/architecture.md)定位实现。修复回归时，尽量先让测试在旧实现上失败；涉及存档或线程生命周期时，保留触发条件和恢复步骤。
3. 代码改动用 `./dev check` 检查。它不会启动服务器。运行时行为需要另走真实路径，性能改动附[可比的场景数据](scenarios/README.md)。纯文档变更核对涉及的链接、命令和事实即可。

[PR 说明](.github/PULL_REQUEST_TEMPLATE.md)写清玩家或开发者能观察到的差异和验证范围。[兼容问题](.github/ISSUE_TEMPLATE/bug.md)附精确版本与最小复现步骤，[性能问题](.github/ISSUE_TEMPLATE/performance.md)附负载和对照条件。不要上传完整世界、第三方模组包或未经清理的日志。

## 提交与 PR 标题

提交标题与 PR 标题统一采用 Conventional Commits 格式 `<type>(<scope>): <变更摘要>`。破坏性变更在右括号后加 `!`，并说明迁移方式。

- 每次提交只表达一个可独立解释的变更。能独立回退的功能分开提交，相关实现和回归测试可以一起提交。
- 按变更目的选择 type，如 `feat`、`fix`、`perf`、`refactor`、`test`、`docs`、`build`、`ci` 或 `chore`。
- scope 必填，用简短的小写名词标明受影响的模块或领域。仓库级改动可用 `repo`。
- 完整标题不超过 72 个字符。直接描述变化，末尾不加句号。
- 复杂改动在标题后空一行，用正文说明问题、原因和取舍。使用 `perf` 时，在正文或关联 PR 中给出可复现的负载、基线和实测差异。

```text
docs(repo): 整理提交和 PR 标题示例
ci(build): 检查重映射后的 Forge 产物
feat(cli): 支持通过命令行管理开发服
test(forge): 在独立服务端验证正式模组包
perf(chunk): 减少重复的区块查询
```
