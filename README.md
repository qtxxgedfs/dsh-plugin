# DSH 自用插件

这个仓库包含两个独立的 DeepSeek Harness（DSH）本地插件包：

| 目录 | 插件 | 作用 |
| --- | --- | --- |
| [`dsh-btw/`](dsh-btw/) | By the way 侧问 | 通过 `/btw` 在不打断主对话的情况下，在右侧栏开启一个只读的侧边对话。 |
| [`dsh-sidebar-tabs/`](dsh-sidebar-tabs/) | 侧栏标签导航 | 右侧栏标签溢出时，在标签条两端显示左右滚动按钮。 |

两个包都是纯 JavaScript、无第三方运行时依赖、无需构建。各自包含 `package.json`、`cordis.patch.yml`、Host/Client 入口、图标、中英文元数据和说明文档。

## 兼容性

- 当前在 DSH `0.3.0-rc.4` 上使用。
- 两个包的 `package.json` 都声明 `engines.dsh: ^0.3.0-rc.3`。
- **By the way 还依赖官方插件 `@deepseek-ai/dsh-client-ui-sidechat`（“侧边对话”）**，且必须在同一个 profile 中启用；应安装与目标机 DSH 版本匹配的官方版本。侧栏标签导航没有这个依赖。

## 在新电脑上安装

1. 将仓库克隆到一个长期保留的位置，例如：

   ```powershell
   git clone https://github.com/qtxxgedfs/dsh-plugin.git D:\DSH\plugins\dsh-plugin
   ```

2. 启动目标机的 DSH，确认版本兼容；如要使用 By the way，先在插件页安装并启用官方“侧边对话”。

3. 在 DSH 的 **插件（Plugins）→ 添加插件（Add plugin）** 中，分别选择包含 `dsh-btw` 和 `dsh-sidebar-tabs` 的目录并启用。不要选择仓库根目录。

   也可以让 DSH 代理使用 `plugin_manager` 的 `install_bundle`，传入相应目录的绝对路径。

本地目录安装会链接到该目录，因此克隆下来的仓库不要随意移动或删除。更新时 `git pull`，然后按 DSH 的插件机制重载/重新启用并验证。

更多用法、限制和实现说明见各插件目录内的 `README.md`。
