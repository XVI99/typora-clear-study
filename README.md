# Typora Clear Study · 清简

给 Windows Typora 添加常用格式栏、直接配色快捷键、图片缩放、逐章折叠和斜杠插入菜单。

这是安装到已有 Typora 上的自定义增强包。请先自行安装并启动一次 Typora。

**当前版本：1.4.5。已在 Windows 的 Typora 0.9.96 上实际验证。** 其他 Typora 版本的内部编辑接口可能不同，兼容范围见 [验证记录](docs/TESTING.md)。

## 功能

| 功能 | 操作方式 |
| --- | --- |
| 加粗 | 保留文字原来的颜色，只改变字重 |
| 文字颜色 | 选中文字，按 `Ctrl+Alt+C` 直接应用当前颜色 |
| 背景颜色 | 选中文字，按 `Ctrl+Alt+H` 直接应用当前背景色 |
| 更换颜色 | 点击颜色图标旁的小箭头，选色后自动记住 |
| 阅读字号 | 在正文中按住 `Ctrl` 滚动鼠标滚轮，或使用工具栏字号 |
| 局部字号 | 仅调整选中的文字，14–36px，并保存到文档 |
| 清除格式 | 分别清除文字颜色、背景色或全部格式 |
| 格式刷 | 点击样本文字后点「取样」，选中目标后按 `Ctrl+Alt+V` |
| 段落排版 | 对齐、行距、首行缩进，以及列表缩进 |
| 图片尺寸 | 点击图片后拖动四角，或输入像素宽度，默认等比缩放 |
| 逐章折叠 | 点击目标标题左侧箭头，单独折叠该章；支持嵌套 |
| 斜杠插入 | 在空白正文段落输入 `/`，选择表格、代码块、流程图、公式等 |

工具栏随窗口宽度自动换行，按实际顶部栏高度定位。进入文件菜单、主题页或偏好设置时自动隐藏，返回文档后恢复。

## 安装

1. 在本仓库的 [Releases](https://github.com/XVI99/typora-clear-study/releases) 下载 Windows ZIP 并解压，或使用 GitHub 的 **Code → Download ZIP**。
2. 保存文档并关闭所有 Typora 窗口。
3. 在解压目录打开 PowerShell，运行：

```powershell
.\scripts\install.ps1
```

若系统提示脚本执行被阻止，可仅对本次启动使用：

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\install.ps1
```

安装器会查找注册表和常见安装位置。便携版或自定义目录可以明确指定：

```powershell
.\scripts\install.ps1 -TyporaPath 'D:\Apps\Typora'
```

运行前检查路径和包结构，不写入文件：

```powershell
.\scripts\install.ps1 -TyporaPath 'D:\Apps\Typora' -Check
```

安装会备份原入口页和相关设置，将增强脚本放入 `%APPDATA%\Typora\ys-custom`，并启用 Clear Study 主题。安装目录受 Windows 权限保护时，需要使用有该目录写权限的 PowerShell。

安装器适用于存在 `resources\app\window.html`、且使用十六进制 `profile.data` 的包结构；遇到不支持的结构会停止。`-Check` 验证包结构和配置格式，不证明其他版本的编辑接口兼容。

## 使用

打开 [快速体验文档](examples/quick-start.md)，即可试用配色、图片缩放、章节折叠和 `/` 菜单。

- 颜色图标直接应用样式，旁边的箭头打开选色框。
- 章节折叠只影响当前窗口的阅读显示；保存和导出保留全部内容。
- `/table`、`/code`、`/flow`、`/math` 可以筛选插入项；也可以只输入 `/` 后用方向键和 Enter 选择。
- `Ctrl+Z` 使用 Typora 原生撤销。
- 文字色、背景色、局部字号、段落布局和图片尺寸以 HTML 样式写入 Markdown；其他软件的显示效果取决于其 HTML/CSS 支持。
- 整体阅读字号保存在本机，不改写文档。默认 18px，可在工具栏选择恢复。

精确选区格式操作限同一普通文字段落，单段上限 32768 字符。包含图片、公式或代码块等复杂内容的段落会提示另行处理。清除「全部格式」会保留文字，同时移除链接和行内代码等格式。

## 更新与恢复

更新时保存并关闭 Typora，用新版本重新运行安装脚本。更新会保留首次安装时的原始备份。

恢复原入口、主题和显示设置：

```powershell
.\scripts\restore.ps1
```

恢复会保留备份文件与停用的扩展源码。文档中已经保存的文字样式和图片尺寸仍然保留。

便携数据目录可为安装和恢复脚本传入 `-DataPath 'D:\Notes\TyporaData'`。该参数应指向包含 `profile.data` 的 Typora 数据目录。

Typora 升级可能覆盖加载入口。升级后先确认兼容范围，再运行 `-Check` 和安装脚本。

## 效率

拖动选区时只记录位置，执行格式操作时才处理当前段落。图片拖动只预览边框，松开鼠标后提交一次；斜杠菜单只检查当前输入段落。章节折叠仅在操作和必要的顶层结构变化时更新。页面切换只观察 `body` 的 class 属性，没有定时扫描全文。

## 源码与验证

```text
src/        增强脚本
themes/     Clear Study 主题
scripts/    Windows 安装和恢复脚本
examples/   体验文档与本地示例图片
tests/      快捷键与安装恢复验证
docs/       已验证范围及限制
```

Windows PowerShell 5.1+；开发检查另需 Node.js：

```powershell
node --check .\src\typora-enhancements.js
node --check .\src\typora-structure.js
node .\tests\wheel.cjs
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tests\installer.tests.ps1
```

版本变化见 [CHANGELOG](CHANGELOG.md)。
