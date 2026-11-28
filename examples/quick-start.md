# 清简体验

点击标题时，顶部格式栏应显示对应层级。每个标题左侧的箭头独立控制该章节。

## 文字颜色与字号

普通文字和**加粗文字**应保持相同的文字颜色，加粗只改变粗细。

<span style="color:#c43d4b">手动设成红色的文字，<strong>加粗后仍保持红色</strong>。</span>

选中这句话中的几个字，按 Ctrl+Alt+C 应用文字颜色，Ctrl+Alt+H 应用背景色。

<span style="color:#285fa8;background-color:#dbeafe;font-size:24px;font-weight:700">这是一处样本格式。</span>

点击样本文字，点「取样」；选中目标文字后按 Ctrl+Alt+V。也可以在「清除」里分别清除字色、背景或全部格式。

<span style="display:inline-block;width:100%;text-align:center;line-height:2">这段文字可用于试对齐、行距和首行缩进。</span>

## 图片缩放

![图片尺寸示例](assets/image-size-demo.svg)

点击图片并拖动四个角，或在尺寸条中输入像素宽度。修改的是显示尺寸，原图片文件保持原样。

## 章节折叠

点击本标题左侧箭头，隐藏这一章的正文，后面的「斜杠插入」仍然显示。

### 子章节

子章节可以独立折叠，父章节重新展开时保留子章节状态。

## 斜杠插入

在下面新建空白普通段落，输入 `/`。用 ↑↓ 选择，Enter / Tab 确认，Esc 关闭。

可试 `/table`、`/code`、`/flow`、`/math`，也可以直接从菜单选。

## 代码与图表

```python
def study(question):
    return "先理解，再验证"
```

```mermaid
graph TD
    A[开始] --> B[处理]
    B --> C[完成]
```
