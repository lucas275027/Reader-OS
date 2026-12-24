# Lucas Reader OS

Obsidian 桌面端的本地阅读插件。支持图书书架、EPUB/PDF 阅读、摘录与知识整理，并提供按需配置的 AI、微信读书和朗读服务。

## V1.0 下载与安装

- [下载可安装插件包](https://github.com/lucas275027/Reader-OS/releases/download/v1.0.0/Lucas-Reader-OS-V1.0.zip)
- [查看 V1.0 Release](https://github.com/lucas275027/Reader-OS/releases/tag/v1.0.0)
- [安装与配置说明](INSTALL.zh-CN.md)
- [干净库安装实测](TEST-REPORT.zh-CN.md)

解压插件包，将 `reader-center` 文件夹放到笔记库的 `.obsidian/plugins/` 下，在 Obsidian 的第三方插件页面启用 Lucas Reader OS，再执行打开阅读中心的命令。完整操作和旧版更新步骤见安装说明。

全局偏好和服务配置位于 **Obsidian 设置 → Lucas Reader OS**；阅读中心的「设置」直接打开此处。字体、排版和阅读选项在阅读器顶部的「字体与排版」中调整。

版本号为 `1.0.0`，仅支持桌面端。插件声明最低 Obsidian 版本为 `1.11.4`；本次在 macOS、Obsidian `1.15.1` 的全新测试库中验证了首次打开、EPUB/PDF 导入与阅读、设置保存及重新安装后的保留。

## 源码与构建

本仓库初始版本来自 V1.0 发布包经过检查的对应源码快照。宿主在 `src/`，修改后的阅读器和引擎在 `vendor/`，修改记录在 `patches/`。构建方法见 [BUILD-SOURCE.md](BUILD-SOURCE.md)。Release 同时附有独立源码 ZIP，方便保存和自行构建。

## 数据与服务

发布包及仓库不携带个人配置、API Key、登录状态、图书、摘录或阅读记录。本地阅读无需配置联网服务；AI、微信读书和在线朗读需要使用接收者自己的账户和服务配置。联网服务的真实调用未包含在本次无真实密钥的安装测试中。

## 上游许可

保留上游作者的版权和许可声明。阅读器及引擎许可分别见 [vendor/koodo-reader/LICENSE](vendor/koodo-reader/LICENSE) 和 [vendor/kookit/LICENSE](vendor/kookit/LICENSE)；安装包保留相应许可及前端第三方许可。
