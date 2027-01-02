---
title: 确认加载版本
order: 2
aliases: [加载失败, 启动失败, 无法识别命令, 版本号]
---
## 核对启动目录

如果控制台不认识 `tickstride version`，先查看本次启动生成的 `logs/latest.log`。搜索 `tickstride`，核对实际加载的文件和版本。

- **没有找到模组**　检查启动脚本使用的服务端目录，JAR 应放在这个目录的 `mods/` 下。
- **存在多个版本**　停服后移走旧版，只保留一个 Tickstride JAR。
- **加载器版本不符**　核对安装页列出的 Minecraft 和 Forge 版本范围。

## 核对参数

在 Forge 启动脚本中查找 `@user_jvm_args.txt`。如果用面板管理服务器，将参数填入 JVM 启动参数一栏。修改后重启服务器。

版本命令显示模组的加载版本。单项优化的设置以启动参数为准。
