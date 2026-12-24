# Lucas Reader OS

在 Obsidian 中管理图书、阅读正文，并把摘录与想法整理成自己的知识。

导入自己的 EPUB 或 PDF 即可开始阅读。微信读书、AI 辅助和在线朗读可以按需连接，本地阅读无需配置 API Key。

**[下载 V1.0 插件包](https://github.com/lucas275027/Reader-OS/releases/download/v1.0.0/Lucas-Reader-OS-V1.0.zip)** · [安装与配置说明](INSTALL.zh-CN.md) · [查看 Release](https://github.com/lucas275027/Reader-OS/releases/tag/v1.0.0)

V1.0 · 插件版本 `1.0.0` · Obsidian 桌面端

## 可以做什么

| 功能 | 用途 |
| --- | --- |
| 图书书架 | 导入 EPUB/PDF，按书名或作者搜索，用分类、标签和排序整理书库，调整视图与封面大小 |
| 正文阅读 | 通过目录切换章节，使用双页或连续滚动，调整字体与排版，恢复阅读进度 |
| 摘录与笔记 | 保存划线和想法，按来源图书展开或收起，在知识中心查看并回到原文 |
| 知识整理与计划 | 将阅读材料整理为知识卡，建立关联，并安排阅读计划 |
| 微信读书 | 配置官方 API 后同步书架与个人笔记，预览确认后导入 Obsidian |
| AI 与朗读 | 使用自己配置的 AI 服务辅助阅读与整理；按需使用系统语音或配置在线朗读 |

## 界面预览

以下截图来自 **V1.0 实际运行界面**。图书、封面、正文和摘录均为合成演示内容，不含个人书架、笔记或服务配置。

### 书架：找到下一本想读的书

搜索、筛选、排序和视图入口集中在顶部；通过侧栏切换书库、微信读书、阅读计划与笔记。

![Reader OS 深色书架：演示图书封面、搜索和整理入口](docs/images/library.png)

### 阅读：目录与正文放在一起

从左侧目录定位章节，在阅读器顶部调整字体、排版与阅读行为。目录、笔记与朗读工具可以按需打开。

![Reader OS 浅色阅读界面：章节目录、正文和底部阅读进度](docs/images/reading.png)

### 知识中心：摘录保留来源

左侧按图书归集摘录，右侧查看原文与自己的想法；需要核对时，可直接回到原文。

![Reader OS 知识中心：按来源图书分组的摘录列表和选中内容](docs/images/knowledge.png)

## 安装 V1.0

1. 下载 **[Lucas-Reader-OS-V1.0.zip](https://github.com/lucas275027/Reader-OS/releases/download/v1.0.0/Lucas-Reader-OS-V1.0.zip)** 并解压。
2. 将解压得到的整个 `reader-center` 文件夹复制到笔记库的 `.obsidian/plugins/` 下。
3. 打开或重启 Obsidian，在 **设置 → 第三方插件** 中启用 **Lucas Reader OS**。
4. 打开命令面板，搜索 `Reader OS`，执行打开阅读中心的命令。
5. 如果首次出现「图书与阅读记录存储」，选择 **使用浏览器存储** 即可继续。
6. 在「我的书架」右上角 **更多操作（⋯）→ 导入图书 → 导入本地图书** 中选择文件，再点击 **导入所选**。导入完成后，点击封面开始阅读。

安装后的目录应为：

```text
你的笔记库/
└── .obsidian/
    └── plugins/
        └── reader-center/
            ├── manifest.json
            ├── main.js
            ├── styles.css
            ├── koodo-build/
            │   └── index.html
            └── licenses/
```

`manifest.json` 应直接位于 `reader-center` 中，避免多套一层文件夹。安装无需 Node.js 或自行编译。macOS 可用 `⌘ ⇧ .` 显示隐藏的 `.obsidian` 文件夹。

完整步骤、服务配置与常见安装注意事项见 **[安装与配置说明](INSTALL.zh-CN.md)**。

## 设置在哪里

| 想调整的内容 | 入口 |
| --- | --- |
| 启动偏好、界面主题、书库行为 | **Obsidian 设置 → Lucas Reader OS → 通用 / 书库** |
| 微信读书、AI、朗读服务 | **Obsidian 设置 → Lucas Reader OS → 微信读书 / AI 服务 / 朗读** |
| 当前阅读的字体、排版与操作 | 阅读器顶部 **字体与排版 → 字体 / 排版 / 阅读** |
| 书库维护、旧资料迁移、回收站 | 书架右上角 **更多操作（⋯）** |
| 快捷键 | Obsidian 原生 **快捷键** 设置 |

阅读中心左下角的「设置」会直接打开 Obsidian 插件设置页。

## 数据与服务

- 图书原文件保存在笔记库的 `Reader Center/Books`。生成的阅读资料、摘录和同步文件位于 `Reader Center` 下；阅读页面也会使用当前设备的本地缓存。
- 发布包不携带个人配置、API Key、登录状态、图书或阅读记录。每位使用者在自己的笔记库中生成自己的数据。
- 联网功能使用你自己配置的服务。AI 会发送完成当前功能所需的阅读上下文，在线朗读会发送待朗读文字；密钥按插件界面所示的存储机制管理。

建议将 `Reader Center` 与笔记库一同备份。详细文件范围见 [隐私检查记录](PRIVACY-CHECK.zh-CN.md)。

## 更新已有安装

备份笔记库并关闭插件，再更新 `manifest.json`、`main.js`、`styles.css`、`licenses` 和完整的 `koodo-build` 目录。

**保留自己的 `data.json`、Obsidian 密钥库与 `Reader Center` 数据目录。** 如果旧插件文件夹名称不同，直接更新原目录，避免安装两个相同 ID 的插件。完整步骤见 [更新说明](INSTALL.zh-CN.md#从旧版更新)。

## 兼容性与验证范围

仅支持 Obsidian 桌面端，插件声明最低版本为 `1.11.4`。V1.0 已在 **macOS、Obsidian 1.15.1** 的全新测试库中验证首次打开、EPUB/PDF 导入与阅读、设置保存，以及重新安装后的数据保留。

本次未使用真实密钥验证联网服务。Windows、Linux 和其他 Obsidian 版本的使用情况可参照 [安装实测记录](TEST-REPORT.zh-CN.md) 中的测试范围。

## 源码、许可与反馈

- [V1.0 对应源码 ZIP](https://github.com/lucas275027/Reader-OS/releases/download/v1.0.0/Lucas-Reader-OS-V1.0-SOURCE.zip) · [构建说明](BUILD-SOURCE.md) · [附件校验文件](https://github.com/lucas275027/Reader-OS/releases/download/v1.0.0/SHA256SUMS.txt)
- 宿主源码在 `src/`，修改后的阅读器与引擎在 `vendor/`，修改记录在 `patches/`。
- 保留上游作者的版权和许可声明，详见 [阅读器许可](vendor/koodo-reader/LICENSE) 与 [引擎许可](vendor/kookit/LICENSE)。安装包也保留了相关第三方许可。
- 遇到问题或有功能建议，可 [提交 Issue](https://github.com/lucas275027/Reader-OS/issues)。请注明插件与 Obsidian 版本，并在截图中遮盖个人信息和密钥。
