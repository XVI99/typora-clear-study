'use strict';
const assert = require('node:assert/strict');
const {normalize} = require('../src/typora-math.js');
const cases = [
  String.raw`y = a_1 y_{\mathrm{near}} + a_2 y_{\mathrm{touch}}
+ a_3 y_{\mathrm{up}} - a_4 y_{\mathrm{cost}}`,
  String.raw`\begin{aligned} f(x) &= \frac{x_i^2}{\sqrt{1+x^2}} \\ g(x) &= \sum_{k=0}^{n} k^2 \end{aligned}`,
  String.raw`A=\begin{pmatrix}1&2\\3&4\end{pmatrix},\quad f(x)=\begin{cases}x&x>0\\0&x\le0\end{cases}`,
  String.raw`\int_0^{\infty} e^{-t}\,dt = 1,\quad \mathbf{v}_{t+1}=\alpha\mathbf{v}_t`
];
for (const body of cases) {
  const raw = '\\[\n' + body + '\n\\]', expected = '$$\n' + body + '\n$$';
  const result = normalize(raw); assert.equal(result.text, expected); assert.equal(result.converted, 1);
  assert.equal(normalize(result.text).text, expected, 'Repeated conversion must be unchanged');
}
assert.equal(normalize(String.raw`正文 \(x_i^2 + \alpha = 1\) 后文`).text, String.raw`正文 $x_i^2 + \alpha = 1$ 后文`);
assert.equal(normalize('\\[\r\nx_1-y_2\r\n\\]').text, '$$\r\nx_1-y_2\r\n$$');
for (const source of [
  '```latex\n\\[x_i\\]\n```', '~~~text\n\\[x_i\\]\n~~~', '`\\(x_i\\)`',
  '    \\[x_i\\]', String.raw`\\[literal\\]`, '$$\n\\[literal\\]\n$$',
  '$x_i=1$', '商品 $20、$30。', '[\nr*{\\mathrm{term}}\n- a_1\n]',
  '\\[\nx_i', '普通 [说明](https://example.com)', String.raw`正则 \(x$\)`
]) assert.equal(normalize(source).text, source, 'Literal, damaged or unmatched text must stay unchanged');
assert.equal(normalize('\\[x_i=1\\]').text, '$$\nx_i=1\n$$');
console.log('PASS: explicit math boundaries, all TeX content and signs, CRLF, idempotence, code and ambiguous text protection');
