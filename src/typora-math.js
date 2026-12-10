/* Preserve explicit TeX boundaries before Markdown can interpret their contents. */
(function (root, factory) {
  'use strict';
  const math = factory();
  if (typeof module === 'object' && module.exports) module.exports = math;
  if (root && root.document) { root.YsTyporaMath = math; math.mount(root); }
}(typeof window === 'object' ? window : null, function () {
  'use strict';
  const ENVIRONMENTS=('align align* alignat alignat* aligned alignedat array Bmatrix bmatrix cases CD eqnarray eqnarray* equation equation* gather gather* gathered matrix multline multline* pmatrix smallmatrix split subarray Vmatrix vmatrix').split(' ');
  function escaped(text, at) {
    let count = 0; while (at > 0 && text[--at] === '\\') count++;
    return count % 2 === 1;
  }
  function closing(text, token, start) {
    let braces=0,fallback=-1;
    for(let at=start;at<text.length;at++){
      if(text[at]==='%'&&!escaped(text,at)){const end=text.indexOf('\n',at);if(end<0)return -1;at=end;continue;}
      if(!escaped(text,at)){
        if(text.slice(at,at+token.length)===token){if(!braces)return at;if(fallback<0)fallback=at;}
        if(text[at]==='{')braces++;else if(text[at]==='}'&&braces)braces--;
      }
    }return fallback;
  }
  function applyEdits(source,edits){let out='',at=0;edits.forEach(edit=>{if(edit.start<at)throw new Error('Overlapping formula edits');out+=source.slice(at,edit.start)+edit.text;at=edit.end;});return out+source.slice(at);}
  function environmentEnd(source,start){
    const tokens=/\\(begin|end)\s*\{([^}]+)\}|%[^\r\n]*/g,stack=[];tokens.lastIndex=start;let match;
    while((match=tokens.exec(source))){if(escaped(source,match.index)||match[0][0]==='%')continue;if(match[1]==='begin')stack.push(match[2]);else{if(stack.pop()!==match[2])return{error:'mismatched-environment',end:tokens.lastIndex};if(!stack.length)return{end:tokens.lastIndex};}}
    return{error:'unclosed-environment',end:source.length};
  }
  function normalize(source,options) {
    if (typeof source !== 'string') throw new TypeError('Expected Markdown text');
    options=options||{};
    const newline=source.includes('\r\n')?'\r\n':'\n',edits=[],expressions=[],issues=[],codeRanges=[],lineStarts=[0];let i=0;
    for(let at=source.indexOf('\n');at>=0;at=source.indexOf('\n',at+1))lineStarts.push(at+1);
    function lineAt(at){let low=0,high=lineStarts.length;while(low<high){const mid=(low+high)>>1;if(lineStarts[mid]<=at)low=mid+1;else high=mid;}return low;}
    function issue(code,start,end,message){issues.push({code:code,start:start,end:end,line:lineAt(start),message:message});}
    function add(start,end,tex,display,kind,prefix){
      prefix=prefix||'';let normalized;
      if(display){
        const continuation=prefix.replace(/([-+*]|\d+[.)])[ \t]+$/,match=>' '.repeat(match.length));
        let body=tex;if(prefix.includes('>'))body=body.replace(/(^|\n)[ \t]*(?:>[ \t]*)+/g,'$1');
        else if(continuation)body=body.replace(new RegExp('(^|\\n)'+continuation.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'g'),'$1');
        body=body.replace(/^\r?\n/,'').replace(/\r?\n[ \t]*$/,'');
        const lineBefore=source.slice(source.lastIndexOf('\n',start-1)+1,start),lead=/^[ \t>]*$/.test(lineBefore)||lineBefore===prefix?'':newline+newline;
        const lineEnd=source.indexOf('\n',end),after=source.slice(end,lineEnd<0?source.length:lineEnd),tail=/^[ \t\r]*$/.test(after)?'':newline+newline;
        normalized=lead+'$$'+newline+body.split(/\r?\n/).map(line=>continuation+line).join(newline)+newline+continuation+'$$'+tail;
      }else normalized='$'+tex+'$';
      expressions.push({start:start,end:end,tex:tex,display:display,kind:kind,line:lineAt(start)});
      if(source.slice(start,end)!==normalized)edits.push({start:start,end:end,text:normalized});
    }
    const front=/^\uFEFF?---[ \t]*\r?\n/.exec(source);
    if(front){const end=/^(?:---|\.\.\.)[ \t]*\r?$/m.exec(source.slice(front[0].length));if(end){i=front[0].length+end.index+end[0].length;codeRanges.push({start:0,end:i});}}
    while (i < source.length) {
      if(source.slice(i,i+4)==='<!--'){const end=source.indexOf('-->',i+4),stop=end<0?source.length:end+3;codeRanges.push({start:i,end:stop});i=stop;continue;}
      if(source[i]==='<'){
        const mml=/^<math\b[^>]*>[\s\S]*?<\/math\s*>/i.exec(source.slice(i));if(mml){i+=mml[0].length;continue;}
        const literal=/^<(pre|code|script|style|textarea)\b[^>]*>/i.exec(source.slice(i));
        if(literal){const end=new RegExp('<\\/'+literal[1]+'\\s*>','i').exec(source.slice(i+literal[0].length)),stop=end?i+literal[0].length+end.index+end[0].length:source.length;codeRanges.push({start:i,end:stop});i=stop;continue;}
        const link=/^<(?:https?:|mailto:)[^>]*>/i.exec(source.slice(i));if(link){i+=link[0].length;continue;}
      }
      if(source[i]==='('&&source[i-1]===']'){let depth=1,end=i+1;for(;end<source.length;end++){if(!escaped(source,end)){if(source[end]==='(')depth++;if(source[end]===')'&&!--depth){end++;break;}}}codeRanges.push({start:i,end:end});i=end;continue;}
      const lineStart = i === 0 || source[i - 1] === '\n';
      if (lineStart) {
        const reference=/^[ \t]*\[[^\]\r\n]+\]:[^\r\n]*(?:\r?\n|$)/.exec(source.slice(i));if(reference){codeRanges.push({start:i,end:i+reference[0].length});i+=reference[0].length;continue;}
        const fence = /^([ \t]*(?:>[ \t]*)*)(`{3,}|~{3,})([^\r\n]*)(?:\r?\n|$)/.exec(source.slice(i));
        if (fence) {
          const rest = source.slice(i + fence[0].length), marker = fence[2][0], size = fence[2].length;
          const end = new RegExp('^[ \\t]*(?:>[ \\t]*)*' + marker + '{' + size + ',}[ \\t]*(?:\\r?\\n|$)', 'm').exec(rest);
          const length = end ? fence[0].length + end.index + end[0].length : source.length - i;
          const language=fence[3].trim().toLowerCase();
          if(language==='math'||language==='equation'||(options.convertTexFences&&/^(tex|latex)$/.test(language))){
            if(!end)issue('unclosed-math-fence',i,i+length,'公式代码块缺少结束标记');
            else add(i+fence[1].length,i+length,rest.slice(0,end.index).replace(/\r?\n$/,''),true,'math-fence',fence[1]);
          }else codeRanges.push({start:i,end:i+length});
          i+=length;continue;
        }
        // Indented Markdown code also remains literal.
        const code = /^(?: {4}|\t)[^\r\n]*(?:\r?\n|$)/.exec(source.slice(i));
        if (code) { codeRanges.push({start:i,end:i+code[0].length});i += code[0].length; continue; }
      }
      if (source[i] === '`' && !escaped(source, i)) {
        const run = /^`+/.exec(source.slice(i))[0];
        let end = source.indexOf(run, i + run.length);
        while (end >= 0 && (source[end - 1] === '`' || source[end + run.length] === '`')) end = source.indexOf(run, end + run.length);
        if (end >= 0) { codeRanges.push({start:i,end:end+run.length});i = end + run.length; continue; }
      }
      const slash=source[i]==='\\'&&!escaped(source,i),dollar=source[i]==='$'&&!escaped(source,i);
      if(slash&&/^\\begin\s*\{/.test(source.slice(i))){
        const begin=/^\\begin\s*\{([^}]+)\}/.exec(source.slice(i)),name=begin[1],found=environmentEnd(source,i);
        if(found.error){issue(found.error,i,found.end,'公式环境的 begin/end 不匹配');i=found.end;continue;}
        if(ENVIRONMENTS.includes(name)||name==='displaymath'||name==='math'){
          const original=source.slice(i,found.end),tex=name==='displaymath'||name==='math'?original.slice(begin[0].length).replace(new RegExp('\\\\end\\s*\\{'+name+'\\}$'),''):original;
          const before=source.slice(source.lastIndexOf('\n',i-1)+1,i),prefix=/^[ \t>]*(?:(?:[-+*]|\d+[.)])[ \t]+)?$/.test(before)?before:'';
          add(i,found.end,tex,name!=='math','environment',prefix);
        }else issue('unsupported-environment',i,found.end,'当前数学引擎不支持该环境：'+name);
        i=found.end;continue;
      }
      if(dollar||(slash&&/[[(]/.test(source[i+1]||''))){
        const display=dollar?source[i+1]==='$':source[i+1]==='[',open=dollar?(display?'$$':'$'):source.slice(i,i+2),close=dollar?open:(display?'\\]':'\\)'),end=closing(source,close,i+open.length);
        if(end<0){if(!dollar||display||/[_^=]|\\[a-zA-Z]/.test(source.slice(i+1,source.indexOf('\n',i)<0?source.length:source.indexOf('\n',i)))){issue('unmatched-delimiter',i,source.length,'公式缺少配对的结束符号');i=source.length;}else i+=open.length;continue;}
        const tex=source.slice(i+open.length,end);
        if(dollar&&!display&&/^\d/.test(tex)&&/\d/.test(source[end+1]||'')){i++;continue;}
        if(!display&&(/\n[ \t]*\r?\n/.test(tex)||(/(?<!\\)\$/.test(tex)&&!dollar))){issue('unsupported-context',i,end+close.length,'行内公式含空段或美元符号，请使用块公式');i=end+close.length;continue;}
        const before=source.slice(source.lastIndexOf('\n',i-1)+1,i),prefix=/^[ \t]*(?:(?:>[ \t]*)+)?(?:(?:[-+*]|\d+[.)])[ \t]+)?$/.test(before)?before:'';
        if(display&&before.includes('|')){
          if(/[\r\n]/.test(tex))issue('table-display-math',i,end+close.length,'表格单元格中的多行公式需要原始行内源码');
          else{const count=edits.length;add(i,end+close.length,tex,false,'table-display','');if(edits.length>count)edits[edits.length-1].text='$\\displaystyle '+tex+'$';}
          i=end+close.length;continue;
        }
        add(i,end+close.length,tex,display,dollar?'dollar':'latex-delimiter',prefix);i=end+close.length;continue;
      }
      i++;
    }
    const damaged=/^[ \t]*(\[|\])[ \t\r]*$/gm;let bad,bareStart=null;
    while((bad=damaged.exec(source))){if(bad[1]==='['){if(bareStart===null)bareStart=bad.index;}else if(bareStart!==null){const raw=source.slice(bareStart,damaged.lastIndex);if(/\\(?:mathrm|frac|begin)|&#(?:x[\da-f]+|\d+);/i.test(raw)&&!expressions.concat(codeRanges,issues).some(item=>bareStart>=item.start&&bareStart<item.end))issue('damaged-formula',bareStart,damaged.lastIndex,'公式边界或下标疑似已损坏，请使用原始源码');bareStart=null;}}
    return {text:applyEdits(source,edits),converted:edits.length,protectedMath:expressions.length,warnings:issues.map(item=>item.code),issues:issues,expressions:expressions,edits:edits,literalRanges:codeRanges,source:source};
  }
  function literalFallback(result){
    const edits=result.edits.slice();result.issues.forEach(issue=>{
      if(edits.some(edit=>issue.start<edit.end&&issue.end>edit.start))return;
      const raw=result.source.slice(issue.start,issue.end),runs=raw.match(/`+/g)||[],marker='`'.repeat(Math.max(3,...runs.map(run=>run.length+1)));
      edits.push({start:issue.start,end:issue.end,text:'\n'+marker+'latex\n'+raw+'\n'+marker+'\n'});
    });return applyEdits(result.source,edits.sort((a,b)=>a.start-b.start));
  }
  function mathML(node){
    const name=node.localName?node.localName.split(':').pop():'';
    const children=Array.from(node.children||[]),values=()=>children.map(mathML),join=()=>values().join('');
    function quote(text){return text.replace(/[\\{}%$#&_]/g,ch=>ch==='\\'?'\\backslash ':'\\'+ch);}
    function variant(text){const type=node.getAttribute('mathvariant'),command={'normal':'mathrm','bold':'mathbf','italic':'mathit','bold-italic':'boldsymbol','double-struck':'mathbb','script':'mathcal','fraktur':'mathfrak','sans-serif':'mathsf','monospace':'mathtt'}[type];return command?'\\'+command+'{'+text+'}':text;}
    if(name==='annotation'||name==='annotation-xml')return '';
    if(name==='semantics'){const tex=children.find(child=>child.localName==='annotation'&&/tex/i.test(child.getAttribute('encoding')||''));return tex?tex.textContent:mathML(children[0]);}
    if(name==='math'||name==='mrow'||name==='mtd'||name==='mpadded')return join();
    if(name==='mi'||name==='mn'){const text=quote(node.textContent);return variant(name==='mi'&&text.length>1&&!node.hasAttribute('mathvariant')?'\\mathrm{'+text+'}':text);}
    if(name==='mo'){const text=node.textContent,map={'∑':'\\sum ','∏':'\\prod ','∫':'\\int ','∮':'\\oint ','∞':'\\infty ','−':'-','≤':'\\le ','≥':'\\ge ','≠':'\\ne ','×':'\\times ','÷':'\\div ','→':'\\to ','∂':'\\partial ','∇':'\\nabla ','∈':'\\in ','∉':'\\notin ','∪':'\\cup ','∩':'\\cap ','⋅':'\\cdot ','⁡':'','⁢':'\\,','⁣':','};return Object.prototype.hasOwnProperty.call(map,text)?map[text]:quote(text);}
    if(name==='mtext'||name==='ms')return '\\text{'+quote(node.textContent)+'}';
    if(name==='mfrac'){const v=values();if(v.length!==2)throw new Error('MathML 分式参数不完整');if(node.getAttribute('linethickness')==='0')return '{'+v[0]+'\\atop '+v[1]+'}';return '\\frac{'+v[0]+'}{'+v[1]+'}';}
    if(name==='msqrt')return '\\sqrt{'+join()+'}';
    if(name==='mroot'){const v=values();if(v.length!==2)throw new Error('MathML 根式参数不完整');return '\\sqrt['+v[1]+']{'+v[0]+'}';}
    if(['msub','msup','msubsup','munder','mover','munderover'].includes(name)){
      const v=values();if(v.length!==(/^(msubsup|munderover)$/.test(name)?3:2))throw new Error('MathML 上下标参数不完整');const base='{'+v[0]+'}';if(name==='msub')return base+'_{'+v[1]+'}';if(name==='msup')return base+'^{'+v[1]+'}';if(name==='msubsup')return base+'_{'+v[1]+'}^{'+v[2]+'}';
      if(/^\\(?:sum|prod|int|oint|lim)\b/.test(v[0]))return v[0]+(name!=='mover'?'_{'+v[1]+'}':'')+(name==='mover'?'^{'+v[1]+'}':name==='munderover'?'^{'+v[2]+'}':'');
      if(name==='mover'&&children[1]){const mark=children[1].textContent,cmd={'¯':'overline','‾':'overline','^':'widehat','ˆ':'widehat','→':'overrightarrow','~':'widetilde','˜':'widetilde'}[mark];if(cmd)return '\\'+cmd+'{'+v[0]+'}';}
      return name==='munder'?'\\underset{'+v[1]+'}{'+v[0]+'}':name==='mover'?'\\overset{'+v[1]+'}{'+v[0]+'}':'\\overset{'+v[2]+'}{\\underset{'+v[1]+'}{'+v[0]+'}}';
    }
    if(name==='mfenced'){const delimit=value=>({'{':'\\{','}':'\\}','⟨':'\\langle','⟩':'\\rangle','‖':'\\Vert','':' . '}[value]||value),v=values(),separators=(node.getAttribute('separators')===null?',':node.getAttribute('separators')).replace(/\s/g,'');let body='';v.forEach((value,index)=>{if(index&&separators)body+=quote(separators[Math.min(index-1,separators.length-1)]);body+=value;});return '\\left'+delimit(node.getAttribute('open')===null?'(':node.getAttribute('open'))+' '+body+'\\right'+delimit(node.getAttribute('close')===null?')':node.getAttribute('close'));}
    if(name==='mtable'){if(children.some(row=>row.localName!=='mtr'||Array.from(row.children).some(cell=>cell.localName!=='mtd')))throw new Error('带标签的 MathML 表格请保留原式');const rows=children.map(row=>Array.from(row.children).map(mathML).join('&'));return '\\begin{matrix}'+rows.join('\\\\')+'\\end{matrix}';}
    if(name==='mspace'){const width=node.getAttribute('width')||'0em';if(!/^-?[\d.]+(?:em|ex|pt|px|mu)$/.test(width))throw new Error('不支持的 MathML 间距单位');return '\\hspace{'+width+'}';}
    if(name==='mphantom')return '\\phantom{'+join()+'}';
    if(name==='mstyle'){let tex=variant(join()),color=node.getAttribute('mathcolor');if(color){if(!/^(?:#[0-9a-f]{3,8}|[a-z]+)$/i.test(color))throw new Error('不支持的 MathML 颜色');tex='{\\color{'+color+'}'+tex+'}';}return tex;}
    if(name==='menclose')return '\\enclose{'+(node.getAttribute('notation')||'longdiv')+'}{'+join()+'}';
    if(name==='none')return '';
    throw new Error('该 MathML 节点需要保留原始源码：'+(name||node.nodeName));
  }
  function extractHTML(html,win){
    const parsed=new win.DOMParser().parseFromString(html,'text/html'),body=parsed.body,formulas=[],issues=[];
    const candidates=Array.from(body.querySelectorAll('.katex-display,.katex,mjx-container,.MathJax_Display,.MathJax,.MathJax_SVG,.MathJax_SVG_Display,math,script[type^="math/tex"],[data-latex],[data-tex]')).filter(node=>!node.closest('pre,code'));
    const outer=candidates.filter(node=>!candidates.some(other=>other!==node&&other.contains(node)));
    outer.forEach((node,index)=>{
      if(!body.contains(node))return;
      let token='YSCLEARSTUDYMATH'+index+'END';while(html.includes(token))token+='X';
      try{
        const adjacent=node.nextElementSibling&&node.nextElementSibling.matches('script[type^="math/tex"]')?node.nextElementSibling:null;
        const annotation=node.querySelector('annotation[encoding*="tex"]'),script=node.matches('script')?node:node.querySelector('script[type^="math/tex"]')||adjacent,mml=node.localName==='math'?node:node.querySelector('math');
        let tex=node.getAttribute('data-latex')||node.getAttribute('data-tex')||(annotation&&annotation.textContent)||(script&&script.textContent)||(mml&&mathML(mml));
        if(!tex)throw new Error('渲染结果没有可恢复的 LaTeX/MathML 源码');
        const existing=normalize(tex);if(existing.expressions.length===1&&existing.expressions[0].start===0&&existing.expressions[0].end===tex.length)tex=existing.expressions[0].tex;
        const display=node.classList.contains('katex-display')||node.classList.contains('MathJax_Display')||node.classList.contains('MathJax_SVG_Display')||/^(block|true)$/.test(node.getAttribute('display'))||(script&&/mode\s*=\s*display/.test(script.type));
        if(node.matches('script')){const previous=node.previousElementSibling;if(previous&&previous.matches('.MathJax,.MathJax_SVG,.MathJax_Preview,.MathJax_SVG_Display'))previous.remove();}
        node.replaceWith(parsed.createTextNode(token));if(adjacent)adjacent.remove();formulas.push({token:token,tex:tex,display:!!display});
      }catch(error){const original=node.outerHTML;node.replaceWith(parsed.createTextNode(token));formulas.push({token:token,tex:original,display:true,literal:true});issues.push(error.message);}
    });
    if(body.querySelector('oMath,oMathPara,[class*="MathType"],object[type*="equation"]')||/m:oMath/i.test(html))issues.push('Word/MathType 对象未提供可恢复的源码，请复制 LaTeX 或 MathML');
    body.querySelectorAll('script,style,iframe,object').forEach(node=>node.remove());
    body.querySelectorAll('*').forEach(node=>Array.from(node.attributes).forEach(attr=>{if(/^on/i.test(attr.name)||/^(href|src)$/i.test(attr.name)&&/^\s*javascript:/i.test(attr.value))node.removeAttribute(attr.name);}));
    return {html:body.innerHTML,formulas:formulas,issues:issues};
  }
  function normalizeMarkup(source,win,options){
    const result=normalize(source,options),matcher=/<math\b[^>]*>[\s\S]*?<\/math\s*>/gi;let match;
    while((match=matcher.exec(source))){
      if(result.literalRanges.concat(result.expressions,result.issues).some(item=>match.index>=item.start&&match.index<item.end))continue;
      const extracted=extractHTML(match[0],win),formula=extracted.formulas[0];
      if(!formula||formula.literal){result.issues.push({code:'unsupported-mathml',start:match.index,end:matcher.lastIndex,line:source.slice(0,match.index).split('\n').length,message:extracted.issues[0]||'MathML 需要原始源码'});continue;}
      const value=formula.display?'\n\n$$\n'+formula.tex+'\n$$\n\n':'$'+formula.tex+'$';result.edits.push({start:match.index,end:matcher.lastIndex,text:value});result.expressions.push({start:match.index,end:matcher.lastIndex,tex:formula.tex,display:formula.display,kind:'mathml'});
    }
    result.edits.sort((a,b)=>a.start-b.start);result.text=applyEdits(source,result.edits);result.converted=result.edits.length;result.protectedMath=result.expressions.length;result.warnings=result.issues.map(item=>item.code);return result;
  }
  function mount(win) {
    const api = win.YsTyporaEnhancements, doc=win.document, write = doc.getElementById('write'),tools=doc.getElementById('ys-typora-tools');
    if (!api || !write || api.math) return;
    const pending=new Map(),renderProblems=new WeakMap();let activeScript=null,panel,summary,details,convertButton,texFences,autoInput;
    const autoKey='ys.typora.math-auto.v1';let autoEnabled=true;
    try{autoEnabled=win.localStorage.getItem(autoKey)!=='false';}catch(_){}
    function autoSource(source){if(!autoEnabled||typeof source!=='string')return source;try{const result=normalizeMarkup(source,win);if(result.issues.length)api.notify('发现 '+result.issues.length+' 处公式需要原始源码，可打开“公式检查”查看');return result.text;}catch(error){api.notify('公式识别未能安全完成，已保留原文');return source;}}
    function ensureExtensions(source){
      const mj=win.MathJax;if(!mj||!mj.Hub||!mj.Ajax)return Promise.resolve();
      const names=[];if(/\\(?:ce|cf|cee)\b/.test(source))names.push('mhchem');if(/\\begin\s*\{CD\}/.test(source))names.push('AMScd');
      return Promise.all(names.map(name=>{if(!pending.has(name))pending.set(name,new Promise(resolve=>mj.Hub.Queue(['Require',mj.Ajax,'[MathJax]/extensions/TeX/'+name+'.js'],resolve)));return pending.get(name);}));
    }
    function rendererIssues(){
      const mj=win.MathJax,result=[];if(!mj||!mj.Hub||!mj.Hub.getAllJax)return result;
      mj.Hub.getAllJax(write).forEach(jax=>{const script=jax.SourceElement&&jax.SourceElement(),errors=(script&&renderProblems.get(script)||[]).slice();
        function visit(node){if(!node||typeof node!=='object')return;if(node.type==='merror')errors.push('渲染语法错误');if(node.type==='mtext'&&node.mathcolor==='red'){const text=(node.data||[]).map(child=>String(child)).join('');if(/^\\[a-zA-Z]+$/.test(text))errors.push('未知命令 '+text);}(node.data||[]).forEach(visit);}
        visit(jax.root);if(jax.texError&&!errors.length)errors.push('渲染语法错误');if(errors.length)result.push({message:Array.from(new Set(errors)).join('；'),tex:jax.originalText||''});
      });return result;
    }
    function inspect(){
      const ed=win.File&&win.File.editor;if(!ed||!api.isEditorView())return null;if(!ed.sourceView.inSourceMode&&ed.store)ed.store();
      const result=normalizeMarkup(ed.getMarkdown(),win,{convertTexFences:!!(texFences&&texFences.checked)}),rendered=rendererIssues();
      if(panel){summary.textContent='识别 '+result.protectedMath+' 处；可转换 '+result.converted+' 处；问题 '+(result.issues.length+rendered.length)+' 处';details.textContent='';result.issues.forEach(item=>{const row=doc.createElement('div');row.className='ys-math-issue';row.textContent='第 '+item.line+' 行：'+item.message;details.appendChild(row);});rendered.forEach(item=>{const row=doc.createElement('div');row.className='ys-math-issue';row.textContent=item.message+'：'+item.tex.slice(0,180);details.appendChild(row);});if(!result.issues.length&&!rendered.length)details.textContent='已识别的公式交给本机 MathJax 渲染；转换不修改公式的运算符和上下标。';convertButton.disabled=!result.converted||win.File.isLocked;}
      return{normalization:result,rendered:rendered};
    }
    function convertDocument(){
      const report=inspect(),ed=win.File&&win.File.editor;if(!report||win.File.isLocked)return false;const result=report.normalization;if(!result.converted)return false;
      const scroll=doc.querySelector('content')||doc.scrollingElement,top=scroll&&scroll.scrollTop;
      if(ed.sourceView.inSourceMode){
        const cm=ed.sourceView.cm,view=cm.getScrollInfo(),selections=cm.listSelections().map(item=>({anchor:cm.indexFromPos(item.anchor),head:cm.indexFromPos(item.head)}));
        function mapped(index){let delta=0;for(const edit of result.edits){if(index<edit.start)break;if(index<=edit.end)return edit.start+delta+Math.min(index-edit.start,edit.text.length);delta+=edit.text.length-(edit.end-edit.start);}return index+delta;}
        cm.operation(()=>{cm.replaceRange(result.text,{line:0,ch:0},cm.posFromIndex(cm.getValue().length),'+clear-study-math');cm.setSelections(selections.map(item=>({anchor:cm.posFromIndex(mapped(item.anchor)),head:cm.posFromIndex(mapped(item.head))})));});cm.scrollTo(view.left,view.top);
      }
      else{if(typeof win.File.reloadContent!=='function')throw new Error('此版本暂不支持整篇转换');win.File.reloadContent(result.text,false,false,false,false);}
      if(scroll)scroll.scrollTop=top;ensureExtensions(result.text).then(()=>{if(scroll)scroll.scrollTop=top;});api.notify('已转换 '+result.converted+' 处公式边界 · Ctrl+Z 撤销');if(panel)panel.hidden=true;return true;
    }
    api.math={normalize:source=>normalizeMarkup(source,win),inspect:inspect,convertDocument:convertDocument,ensureExtensions:ensureExtensions,rendererIssues:rendererIssues,extractHTML:html=>extractHTML(html,win),get autoEnabled(){return autoEnabled;}};
    if(tools){
      const style=doc.createElement('style');style.textContent='#ys-typora-tools .ys-math-issue{padding:7px 0;border-bottom:1px solid #e5eaf1;overflow-wrap:anywhere}#ys-typora-tools .ys-math-details{max-height:240px;overflow:auto;margin:10px 0;font-size:12px}';doc.head.appendChild(style);
      const button=doc.createElement('button');button.type='button';button.textContent='公式检查';button.title='检查全文公式、转换标准写法并查看渲染错误';button.addEventListener('mousedown',event=>event.preventDefault());tools.querySelector('.ys-bar').appendChild(button);
      panel=doc.createElement('div');panel.className='ys-popup ys-math-panel';panel.hidden=true;panel.setAttribute('aria-label','公式兼容检查');tools.appendChild(panel);summary=doc.createElement('div');summary.className='ys-popup-title';details=doc.createElement('div');details.className='ys-math-details';convertButton=doc.createElement('button');convertButton.type='button';convertButton.textContent='转换标准公式写法';convertButton.addEventListener('click',()=>{try{convertDocument();}catch(error){api.notify(error.message);}});panel.appendChild(summary);panel.appendChild(details);panel.appendChild(convertButton);
      const label=doc.createElement('label');label.style.display='block';label.style.margin='10px 0';texFences=doc.createElement('input');texFences.type='checkbox';texFences.setAttribute('aria-label','包含 TeX/LaTeX 代码块');texFences.addEventListener('change',inspect);label.appendChild(texFences);label.appendChild(doc.createTextNode(' 包含 TeX/LaTeX 代码块'));panel.insertBefore(label,convertButton);
      const automatic=doc.createElement('label');automatic.style.display='block';automatic.style.margin='10px 0';autoInput=doc.createElement('input');autoInput.type='checkbox';autoInput.checked=autoEnabled;autoInput.setAttribute('aria-label','打开文档自动识别标准公式');autoInput.addEventListener('change',()=>{autoEnabled=autoInput.checked;try{win.localStorage.setItem(autoKey,String(autoEnabled));}catch(_){}api.notify(autoEnabled?'已开启自动公式识别，重新打开文档时生效':'已关闭自动公式识别');});automatic.appendChild(autoInput);automatic.appendChild(doc.createTextNode(' 打开文档自动识别标准公式'));panel.insertBefore(automatic,label);
      button.addEventListener('click',()=>{tools.querySelectorAll('.ys-popup').forEach(other=>{if(other!==panel)other.hidden=true;});panel.hidden=!panel.hidden;if(!panel.hidden){inspect();panel.style.left=Math.max(8,Math.min(button.getBoundingClientRect().left,win.innerWidth-286))+'px';panel.style.top=(tools.getBoundingClientRect().height+8)+'px';}});
      doc.addEventListener('mousedown',event=>{if(!panel.contains(event.target)&&event.target!==button)panel.hidden=true;});win.addEventListener('keydown',event=>{if(event.key==='Escape')panel.hidden=true;},true);tools.addEventListener('ys-editor-viewchange',()=>{if(!api.isEditorView())panel.hidden=true;});
    }
    const mj=win.MathJax;
    if(mj&&mj.Hub&&mj.Hub.Register)mj.Hub.Register.StartupHook('TeX Jax Ready',()=>{
      mj.InputJax.TeX.prefilterHooks.Add(data=>{activeScript=data.script;if(activeScript)renderProblems.set(activeScript,[]);});mj.InputJax.TeX.postfilterHooks.Add(()=>{activeScript=null;});
      mj.Hub.Register.MessageHook('TeX Jax - undefined control sequence',message=>{if(activeScript){const errors=renderProblems.get(activeScript)||[];errors.push('未知命令 '+message[1]);renderProblems.set(activeScript,errors);}});
      mj.Hub.Register.MessageHook('TeX Jax - parse error',message=>{const script=message[4];if(script){const errors=renderProblems.get(script)||[];errors.push(String(message[1]));renderProblems.set(script,errors);}});
    });
    win.document.addEventListener('paste', function (event) {
      const editor = win.File && win.File.editor, data = event.clipboardData, target = event.target;
      if (event.defaultPrevented || !api.isEditorView() || !editor || win.File.isLocked || write.getAttribute('contenteditable') === 'false' || editor.sourceView.inSourceMode || !data || !target.closest || !target.closest('#write') || target.closest('.CodeMirror,.md-fences,.md-math-block,.md-htmlblock,input,textarea')) return;
      const markdown=data.getData('text/markdown'),plain=markdown||data.getData('text/plain'),html=data.getData('text/html');
      if((!plain&&!html)||plain.length>1000000||html.length>2000000)return;
      let source=plain,rich=null,richCount=0;
      if(!markdown&&(html||/^\s*<math\b/i.test(plain))){
        rich=extractHTML(html||plain,win);
        if(rich.formulas.length){
          if(editor.UserOp&&editor.UserOp.getMarkdownSourceFrom){
            const prepared=editor.UserOp.prepMarkHtml?editor.UserOp.prepMarkHtml(rich.html,editor).html():rich.html;
            source=editor.UserOp.getMarkdownSourceFrom(prepared);
          }else if(rich.html.replace(/YSCLEARSTUDYMATH\d+ENDX*/g,'').trim()==='')source=rich.html;
          else{api.notify('当前环境无法保留富文本格式，请复制 Markdown 源码');return;}
          rich.formulas.forEach(item=>{const value=item.literal?'\n\n```xml\n'+item.tex+'\n```\n\n':item.display?'\n\n$$\n'+item.tex+'\n$$\n\n':'$'+item.tex+'$';source=source.split(item.token).join(value);});richCount=rich.formulas.length;
        }else if(rich.issues.length){source='```xml\n'+html+'\n```';richCount=1;}
      }
      const result=normalizeMarkup(source,win);if(!result.protectedMath&&!result.issues.length&&!richCount)return;
      const wholeFormula=result.protectedMath===1&&result.expressions[0]&&source.slice(0,result.expressions[0].start).trim()===''&&source.slice(result.expressions[0].end).trim()==='';
      if(!markdown&&html&&!richCount&&!wholeFormula){api.notify('含公式的富文本请使用“复制 Markdown 源码”，以保留下标和运算符');return;}
      const text=result.issues.length?literalFallback(result):result.text;
      event.preventDefault();event.stopImmediatePropagation();
      function insert(){try{editor.writingArea.focus();editor.insertText(text);api.notify(result.issues.length||rich&&rich.issues.length?'存在无法安全转换的公式，原始源码已保存在代码块中':'已按公式源码粘贴 · Ctrl+Z 撤销');}catch(error){api.notify('公式粘贴失败，可撤销后重试：'+(error.message||'未知错误'));}}
      if(/\\(?:ce|cf|cee)\b|\\begin\s*\{CD\}/.test(text)&&win.MathJax&&win.MathJax.Hub){
        const file=win.File.filePath,selection=win.getSelection(),range=selection&&selection.rangeCount?selection.getRangeAt(0).cloneRange():null,startText=range&&range.startContainer.textContent,endText=range&&range.endContainer.textContent;
        ensureExtensions(text).then(()=>{const current=win.getSelection(),currentRange=current&&current.rangeCount?current.getRangeAt(0):null;if(win.File.filePath!==file||range&&(!range.startContainer.isConnected||!range.endContainer.isConnected||range.startContainer.textContent!==startText||range.endContainer.textContent!==endText||!currentRange||range.compareBoundaryPoints(0,currentRange)!==0||range.compareBoundaryPoints(2,currentRange)!==0)){api.notify('编辑位置已变化，请重新粘贴');return;}if(range){current.removeAllRanges();current.addRange(range);}insert();});
      }else insert();
    }, true);
    const editor=win.File&&win.File.editor;
    if(editor&&editor.getMarkdown&&typeof win.File.reloadContent==='function'){
      const nativeReload=win.File.reloadContent,nativeReset=editor.reset;
      win.File.reloadContent=function(source){const args=Array.from(arguments);args[0]=args[5]===true?source:autoSource(source);return nativeReload.apply(this,args);};
      if(nativeReset)editor.reset=function(source){const args=Array.from(arguments);args[0]=autoSource(source);return nativeReset.apply(this,args);};
      // Normalize the first loaded document as well as later native loads. Never
      // write its file automatically; retain an undo step if edits already exist.
      if(!editor.sourceView.inSourceMode){
        const edited=win.File.isDocumentEdited?win.File.isDocumentEdited():true;if(edited&&editor.store)editor.store();const original=editor.getMarkdown(),normalized=autoSource(original);
        if(normalized!==original){const scroll=doc.querySelector('content')||doc.scrollingElement,top=scroll&&scroll.scrollTop;nativeReload.call(win.File,normalized,!edited,false,!edited,false);if(scroll){scroll.scrollTop=top;win.requestAnimationFrame(()=>{scroll.scrollTop=top;});}}
      }
    }
    if(editor&&editor.getMarkdown&&win.MathJax&&win.MathJax.Hub){
      ensureExtensions('\\ce{} \\begin{CD}').then(()=>{
        if(!/\\(?:ce|cf|cee)\b|\\begin\s*\{CD\}/.test(editor.getMarkdown()))return;
        const mj=win.MathJax;
        // The first document may already have been typeset before our loader.
        // Rebuild its label registry with the formulas to avoid duplicate labels.
        mj.Hub.Queue(()=>{const tex=mj.InputJax&&mj.InputJax.TeX;if(tex&&tex.resetEquationNumbers)tex.resetEquationNumbers();},['Reprocess',mj.Hub,write]);
      });
    }
  }
  return {normalize:normalize,mount:mount,environments:ENVIRONMENTS,applyEdits:applyEdits,literalFallback:literalFallback,mathML:mathML,extractHTML:extractHTML};
}));
