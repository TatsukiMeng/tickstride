# Rust 与 Java 联调

[选型规则](../docs/engineering.md#java-与-rust-的取舍)决定哪些计算值得尝试。普通模组构建和服务器启动不需要 Rust。验证入口使用 [BatchCounter](java/io/github/tatsukimeng/tickstride/bridge/BatchCounter.java)，只在独立验证和测试模组中使用。

## 新机器首次验证

安装 rustup、对应平台的链接器、[仓库指定的 Bun](../package.json) 和同架构的 JDK 17。macOS 使用 Xcode Command Line Tools，Linux 使用 glibc 和系统 C 工具链，Windows 使用 MSVC Build Tools 及对应架构的 Windows SDK。将 JAVA_HOME 指向 JDK 根目录，或确保 java 和 javac 在 PATH 上。Rust 版本和组件由 [rust-toolchain.toml](rust-toolchain.toml) 管理。首次构建需要联网。

从仓库根目录执行。以下命令可直接用于 PowerShell，不需要 Bash 或 Minecraft。独立 JNI 检查只用 Bun 内置 API。

```text
bun tools/native.ts build
bun tools/native.ts check
bun tools/native.ts bench
```

- build 在本机构建 release 动态库。check 加上 rustfmt、Clippy、Rust 单测和 JDK 的 `-Xcheck:jni`，比较 Java、Rust 和独立参考值。bench 先检查一致性，再对比批量调用耗时。
- 游戏联调用 `bun tools/native.ts gametest`，需要[目标构建环境](../CONTRIBUTING.md#从干净检出开始)。默认目标见 [targets/default](../targets/default)。要求实际出现“Tickstride JNI 批量调用通过”和必选测试通过两条日志。普通 GameTest 使用 Java。正式冒烟另走[开发指南](../docs/development.md#正式-jar-冒烟测试)。
- macOS 和 Linux 还可用 `./dev native check`、`./dev native bench`、`./dev native gametest`、`./dev native format`。format 只整理 Rust。指定游戏目标的例子为 `./dev --target 1.20.1/forge native gametest`。

## 平台规划

按 Rust 宿主三元组隔离本地构建结果，路径为 `native/target/<三元组>/release/`。Java 通过 System.mapLibraryName 解析库名。x86 指 64 位 x86_64，ARM64 对应 aarch64。表中列出构建目标，实测范围另见[兼容性](../docs/compatibility.md)。

| 系统 | x86_64 | ARM64 | 动态库 |
| --- | --- | --- | --- |
| Windows | x86_64-pc-windows-msvc | aarch64-pc-windows-msvc | tickstride_jni.dll |
| Linux | x86_64-unknown-linux-gnu | aarch64-unknown-linux-gnu | libtickstride_jni.so |
| macOS | x86_64-apple-darwin | aarch64-apple-darwin | libtickstride_jni.dylib |

验收记录写明操作系统、Rust 宿主、JDK 版本和架构、是否转译、加载结果及 GameTest 覆盖范围。切换机器先核对 `rustc --print host-tuple`（在 native 目录执行）和 `java -XshowSettings:properties -version` 的 os.arch。加载失败时核对两者位数、ABI 与库依赖。显式要求 Rust 的检查遇到链接错误直接失败。交叉 cargo check 只证明代码可通过目标类型检查，不能代替链接和运行。Linux 的 glibc 最低兼容版本需要在发布环境单独验证。

## 代码归属

| 目录 | 职责 |
| --- | --- |
| [kernels](kernels/src/lib.rs) | 纯 Rust 算法和单测，不依赖 JNI、游戏或 Loader |
| [jni](jni/src/lib.rs) | JNI 符号、参数读取与异常转换。只在调用期间使用当前线程的环境和局部引用 |
| [java](java/) | 绑定、加载和 Java 参考实现。后端在初始化选择，调用方只提交批量数据 |
| [test](test/BatchCheck.java) | 独立 JVM 的差分测试和批量成本实验 |
| [构建入口](../tools/native.ts) | 选择宿主目标、编译 Java、调用 Cargo、把动态库目录传给测试进程 |

按算法领域组织代码。平台相关的实现只在实际出现指令集或系统差异时拆分，保持相同的批量语义。JNI 不复制各平台算法。破坏参数或返回值语义的改动使用新的版本化符号，防止旧库误配。

## 如何解释成本实验

输入为已准备好的 long 数组，每个批量先预热五轮，随后九轮交替顺序，报告每批耗时中位数。阈值随调用改变，累计结果写入 volatile 字段。Java 和 Rust 都统计严格大于阈值的元素。JNI 一次接收整批，内部每段最多复制 512 个 long 到栈上，避免逐元素访问 JVM。空批量包含进入绑定和查询长度的成本。

[M4 测量记录](../docs/research/jni-batch-count.md)列出一组可复现的输入与结果。这项实验覆盖数组读取、JNI、计算与返回，不覆盖游戏对象提取、调度、世界写回或多人负载。小批量差异和临界点会随硬件、JIT 和输入分布改变，不能据此设置通用分派阈值。真实优化用相同工作负载的完整服务端对照决定是否启用。
