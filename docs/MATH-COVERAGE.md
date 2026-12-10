# 公式兼容清单

本版针对 Windows Typora 0.9.96，自带 MathJax 2.7.5。增强层负责在 Markdown 解析前保护并识别公式，MathJax 负责数学渲染。

## 可直接识别的输入

| 输入 | 处理方式 |
| --- | --- |
| `$...$`、`\(...\)` | 行内公式；保留内部 TeX |
| `$$...$$`、`\[...\]` | 块公式，统一为独立的 `$$` 行 |
| 裸 `\begin{...} ... \end{...}` | 下列 27 种标准环境自动补块公式边界 |
| math / equation 代码块 | 明确标记的数学代码块转成公式 |
| tex / latex 代码块 | 默认作为代码保留；公式检查中明确勾选后转换 |
| KaTeX、MathJax 富文本 | 提取原始 TeX 注释、MathJax script、data-latex/data-tex |
| 常见结构化 MathML | 转换分式、根式、上下标、矩阵、围栏、文字、重音及常见字体结构 |
| 引用、列表中的公式 | 保留段落结构；单行表格块公式改为行内展示式，避免破坏表格 |

标准环境共 27 种：`align`、`align*`、`alignat`、`alignat*`、`aligned`、`alignedat`、`array`、`Bmatrix`、`bmatrix`、`cases`、`CD`、`eqnarray`、`eqnarray*`、`equation`、`equation*`、`gather`、`gather*`、`gathered`、`matrix`、`multline`、`multline*`、`pmatrix`、`smallmatrix`、`split`、`subarray`、`Vmatrix`、`vmatrix`。另处理 math / displaymath 别名。

## 已检查的公式类别

| 类别 | 例子 |
| --- | --- |
| 基础符号 | 上下标、希腊字母、关系符号、分式、根式、可伸缩括号 |
| 微积分 | 极限、求导、偏导、积分、多重积分、求和与连乘 |
| 线性代数 | 向量、张量、矩阵、行列式、范数、内积 |
| 概率与优化 | 条件概率、期望、方差、argmin、带约束表达式 |
| 集合与逻辑 | 并交集、包含关系、量词、逻辑运算 |
| 多行排版 | 对齐方程、分段函数、数组、多行推导 |
| 标注与样式 | 中文文字、字体、重音、上下括注、颜色、取消线和框线 |
| 定义与引用 | 数学模式中的自定义宏、环境、tag、label、eqref |
| 化学式 | mhchem 的分子、离子、同位素、反应式 |
| 交换图 | AMScd 的 CD 环境 |

可直接打开[正常公式示例](../examples/公式兼容示例.md)。错误样例只保留在 tests 中，不放入日常体验文档。

## 使用与保护

打开文档默认自动识别，处理结果先留在内存，手动保存才写入文件。工具栏「公式检查」可关闭打开时自动识别，也可手动转换全文并一次撤销。粘贴是一次原生插入，可用 `Ctrl+Z` 撤销。

普通代码块、行内代码、缩进代码、HTML 代码示例、链接地址、文档头部元数据和常见价格文本受保护。普通输入、光标移动不扫描全文；识别仅在加载、粘贴或主动检查时执行。

MathJax 支持数学模式的 TeX/LaTeX，范围见[官方 2.7 文档](https://docs.mathjax.org/en/v2.7/tex.html)。任意宏包、TikZ、完整 LaTeX 文档排版、图片/OLE 中没有源码的公式，以及已经丢失的下标和正负号，不在可保证恢复范围内。未知命令和语法错误会列在公式检查中；无法安全提取的粘贴内容保留源码并提示。数学识别无法判断一条语法有效的公式是否符合作者的数学意图。

## 验证与复现

273 组源码转换变体通过；本机原版 MathJax 实际渲染 95 个正常样例，并识别 4 个故意错误的样例。另测试延后加载化学式和交换图扩展，已有标签及宏保持有效。独立的实际 Typora 窗口通过 7 类输入的自动显示、手动转换、单步撤销、重做和保存检查。详细范围见[验证记录](TESTING.md)。

源码检查：

```powershell
node .\tests\math.cjs
node .\tests\math-coverage.cjs
```

使用已安装 Typora 的原版 MathJax 运行浏览器渲染与回归检查：

```powershell
node .\tests\math-render.cjs --typora 'D:\Typora'
```

脚本只读取安装目录，将 MathJax 提取到独立临时目录，使用 Edge 的隔离配置运行测试，输出 JSON 报告路径；不改动 Typora 或用户资料。需要 Node.js 和 Microsoft Edge，可用 `--browser` 指定浏览器可执行文件。
