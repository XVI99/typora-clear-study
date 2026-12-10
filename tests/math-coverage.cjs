'use strict';
const assert=require('node:assert/strict'),math=require('../src/typora-math'),corpus=require('./math-corpus');
let variants=0;
for(const sample of corpus.filter(item=>!item.error)){
  for(const [open,close] of [['\\[','\\]'],['$$','$$']]){
    const input=open+'\n'+sample.tex+'\n'+close,result=math.normalize(input);
    assert.equal(result.expressions.length,1,sample.id);assert.equal(result.expressions[0].tex,'\n'+sample.tex+'\n',sample.id+' source changed');assert.equal(math.normalize(result.text).text,result.text,sample.id+' repeat changed');assert.deepEqual(result.issues,[],sample.id+' warning');variants++;
  }
  if(!sample.tex.includes('\n')&&!sample.tex.includes('$')){
    const result=math.normalize('正文 \\('+sample.tex+'\\) 说明');assert.equal(result.text,'正文 $'+sample.tex+'$ 说明',sample.id+' inline failed');variants++;
  }
}
for(const sample of corpus.filter(item=>item.category==='environment')){
  const result=math.normalize(sample.tex);assert.equal(result.converted,1,sample.id+' bare environment');assert.equal(result.expressions[0].tex,sample.tex);assert.deepEqual(result.issues,[]);variants++;
}
assert.equal(math.environments.length,corpus.filter(item=>item.category==='environment').length);
for(const source of ['> \\[\n> x_i=1\n> \\]','- \\[\n  x_i=1\n  \\]','```math\nx_i=1\n```','~~~equation\nx_i=1\n~~~','前文 $$x_i=1$$ 后文','\\(x_i\n+y_i\\)','\\begin{math}x_i\\end{math}','\\begin{displaymath}x_i\\end{displaymath}']){
  const result=math.normalize(source);assert.equal(result.protectedMath,1,source);assert.equal(result.converted,1,source);assert.equal(math.normalize(result.text).text,result.text,source+' not stable');variants++;
}
for(const source of ['普通 $x$ 文字','数字 $42$ 文字','价格 $20 和 $30。','```latex\n\\[x_i\\]\n```','    \\[x_i\\]'])assert.equal(math.normalize(source).text,source);
assert.equal(math.normalize('| a | $$x_i$$ |').text,'| a | $\\displaystyle x_i$ |');
assert.equal(math.normalize('$ x_i $').protectedMath,1);
for(const [source,code] of [['\\[\nx_i','unmatched-delimiter'],['\\begin{align}x\\end{matrix}','mismatched-environment'],['\\begin{tikzpicture}x\\end{tikzpicture}','unsupported-environment'],['[\nr*{\\mathrm{a}}\n- b_1\n]','damaged-formula'],['| a | $$x_i\n+y_i$$ |','table-display-math']]){
  const result=math.normalize(source);assert.equal(result.text,source);assert(result.warnings.includes(code),source);const fallback=math.literalFallback(result);result.issues.forEach(issue=>assert(fallback.includes(source.slice(issue.start,issue.end)),'Fallback lost original source'));
}
console.log('PASS:',variants,'source-preserving conversion variants;',math.environments.length,'standard environments; damaged inputs retain source with diagnostics');
