# Typora Clear Study · 清简

给 Windows Typora 添加常用格式栏、直接配色快捷键、图片缩放、逐章折叠和斜杠插入菜单。

下载 Release 中的 Windows ZIP 并完整解压。尚未安装兼容 Typora 时，先运行附带的 **typora-setup-x64(1).exe**；安装完成后双击 **启动清简Typora.exe**，即可自动配置并启动。首次配置无需手动运行命令，也无需先生成配置文件。

**当前版本：1.7.0。编辑增强已在 Windows 的 Typora 0.9.96 上实际验证。** 启动器只为已验证的版本自动配置；其他版本会提示尚未适配。兼容范围见 [验证记录](docs/TESTING.md)。

## 功能

| 功能 | 操作方式 |
| --- | --- |
| 加粗 | 保留文字原来的颜色，只改变字重 |
| 文字颜色 | 选中文字，按 `Ctrl+Alt+C` 直接应用当前颜色 |
| 背景颜色 | 选中文字，按 `Ctrl+Alt+H` 直接应用当前背景色 |
| 更换颜色 | 点击颜色图标旁的小箭头，选色后自动记住 |
| 阅读字号 | 在正文中按住 `Ctrl` 滚动鼠标滚轮，或使用工具栏字号 |
| 阅读页宽 | 工具栏「页宽」可选自适应、920px、1200px，或自定义像素和百分比 |
| 局部字号 | 仅调整选中的文字，14–36px，并保存到文档 |
| 清除格式 | 分别清除文字颜色、背景色或全部格式 |
| 格式刷 | 点击样本文字后点「取样」，选中目标后按 `Ctrl+Alt+V` |
| 段落排版 | 对齐、行距、首行缩进，以及列表缩进 |
| 图片尺寸 | 点击图片后拖动四角，或输入像素宽度，默认等比缩放 |
| 表格尺寸 | 拖竖边调列宽、横边调最小行高，松开后保存；双击边线恢复自动大小 |
| 有序列表 | 选择数字、字母、罗马数字、中文或多级编号，可设置起始编号 |
| 输入光标 | 调整粗细、高度、颜色和闪烁，也能恢复原生光标 |
| 文件排序 | 文件侧栏顶部选择名称自然顺序、名称字母顺序或修改时间，支持升降序 |
| 逐章折叠 | 点击目标标题左侧箭头，单独折叠该章；支持嵌套 |
| 斜杠插入 | 在空白正文段落输入 `/`，选择表格、代码块、流程图、公式等 |
| 公式兼容 | 打开文档及粘贴时识别标准公式、多行环境、化学式、交换图与常见 MathML |
| 公式检查 | 查看待转换位置与渲染错误，整篇转换支持一次撤销，可关闭打开时自动识别 |

工具栏随窗口宽度自动换行，按实际顶部栏高度定位。进入文件菜单、主题页或偏好设置时自动隐藏，返回文档后恢复。

## 安装

1. 在本仓库的 [Releases](https://github.com/XVI99/typora-clear-study/releases/latest) 下载 Windows ZIP 并完整解压。
2. 尚未安装兼容 Typora 时，先运行包中的 **typora-setup-x64(1).exe**（产品版本 0.9.96）。已有兼容版本可跳过这一步。
3. 首次配置或更新前，保存文档并关闭 Typora。
4. 双击解压目录中的 **启动清简Typora.exe**。

GitHub 的 **Code → Download ZIP** 提供源码和清简启动器，不包含 Typora 安装包；需要完整安装包时请使用 Release 的 Windows ZIP。

启动器会自动查找 Typora；找不到时，点「选择程序」，选中 Typora.exe。配置成功后会打开体验文档，之后双击即可启动。它会记住所选路径，已配置的版本再次启动时不会重写 Typora 的偏好设置。

安装目录需要额外写入权限时，启动器提供「授权配置并启动」按钮。完成授权后，Typora 仍由原来的普通用户启动。有正在使用的 Typora 时，先提示保存关闭，不强制结束进程。

「恢复原配置」按钮可恢复入口、主题和显示设置。安装包信息见 [下载与兼容说明](docs/DOWNLOADS.md)。清简启动器为已安装的兼容 Typora 应用增强功能，不会自动运行附带的 Typora 安装程序。

### 手动安装（可选）

保留 PowerShell 入口，便于便携版或自定义数据目录使用：

```powershell
.\scripts\install.ps1
```

手动首次配置且尚无 `profile.data` 时，可追加 `-InitializeProfile`；桌面启动器会自动处理这一情况。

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

表格、列表编号、光标和文件排序的操作见[编辑工具说明](docs/EDITING.md)。

公式可直接打开[正常公式示例](examples/公式兼容示例.md)。支持的写法、数学类别与边界见[公式兼容清单](docs/MATH-COVERAGE.md)。自动识别只在内存中处理文档，保存时才写入标准的 `$` / `$$` 写法；工具栏「公式检查」可关闭自动识别。

- 颜色图标直接应用样式，旁边的箭头打开选色框。
- 章节折叠只影响当前窗口的阅读显示；保存和导出保留全部内容。
- `/table`、`/code`、`/flow`、`/math` 可以筛选插入项；也可以只输入 `/` 后用方向键和 Enter 选择。
- `Ctrl+Z` 使用 Typora 原生撤销。
- 文字色、背景色、局部字号、段落布局和图片尺寸以 HTML 样式写入 Markdown；其他软件的显示效果取决于其 HTML/CSS 支持。
- 整体阅读字号保存在本机，不改写文档。默认 18px，可在工具栏选择恢复。
- 配色后光标停在刚处理的文字末尾，继续输入不会跳到文档末尾；格式操作保留当前滚动位置。
- 阅读页宽默认随编辑区域铺开，窄窗口自动收缩；可在「自定义页宽」输入 `1400px` 或 `90%`。选择保存在本机，不改写文档。页面高度随内容延伸；打印和 PDF 导出的 A4/A3 等纸张尺寸在 Typora 的打印或导出设置中单独选择。
- 表格尺寸和编号样式通过少量行内 HTML 信息随 Markdown 保存。换电脑使用清简增强包可恢复；其他 Markdown 软件是否显示相同编号取决于其支持范围。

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

公式识别在文档加载、粘贴或点击检查时运行；普通输入和光标移动不扫描全文。化学式与交换图使用本机已附带的 MathJax 扩展，不联网下载。

启动器只在启动和点击操作时检测，完成后退出，没有常驻后台服务。

## 源码与验证

```text
src/        增强脚本
themes/     Clear Study 主题
scripts/    Windows 安装和恢复脚本
launcher/   桌面启动器源码、清单和构建入口
examples/   体验文档与本地示例图片
tests/      快捷键与安装恢复验证
docs/       已验证范围及限制
```

Windows PowerShell 5.1+；开发检查另需 Node.js：

```powershell
node --check .\src\typora-enhancements.js
node --check .\src\typora-structure.js
node .\tests\wheel.cjs
node .\tests\math.cjs
node .\tests\math-coverage.cjs
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tests\installer.tests.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tests\launcher.tests.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\launcher\build.ps1
```

版本变化见 [CHANGELOG](CHANGELOG.md)。
