# 1.0.1 对应源码与构建

此快照包含修改后的宿主、阅读器与引擎源码、依赖锁和上游许可，已经应用补丁。普通安装不需要构建。

使用 Node.js 22 或更新版本，从 source 目录执行：

    npm ci
    npx --yes yarn@1.22.22 --cwd vendor/koodo-reader install --frozen-lockfile --ignore-scripts
    npx --yes yarn@1.22.22 --cwd vendor/kookit install --frozen-lockfile --ignore-scripts
    node build-shared-reader.mjs
    npm run build

构建入口会临时应用界面资源并在结束后恢复。当前引擎生成文件已随源码提供，worker baseURI 使用 document.baseURI。若重新构建引擎，前端构建前也需要将其 baseURI:import.meta.url 替换为 baseURI:document.baseURI，避免编译器写入本机路径。

根目录 main.js、manifest.json、styles.css，以及重命名为 koodo-build 的 vendor/koodo-reader/build 组成安装目录。保留各 vendor/LICENSE 和前端生成的第三方许可。修改记录位于 patches；此快照可直接构建，无需再次 bootstrap。
