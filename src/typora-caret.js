/* A configurable, view-only insertion caret. No document changes or timers. */
(function () {
  'use strict';
  const api = window.YsTyporaEnhancements, tools = document.getElementById('ys-typora-tools'), write = document.getElementById('write');
  if (!api || !tools || !write || api.caretReady) return;
  api.caretReady = true;
  const key = 'ys.typora.caret.v1', defaults = {enabled:true,width:3,height:110,color:'#285fa8',blink:false};
  let settings = Object.assign({},defaults), raf = 0, hintPosition = null;
  function normalize(value) {
    value = value || {};
    return {enabled:value.enabled !== false,width:Math.max(1,Math.min(8,Number(value.width)||3)),height:Math.max(80,Math.min(160,Number(value.height)||110)),color:/^#[0-9a-f]{6}$/i.test(value.color||'')?value.color:defaults.color,blink:value.blink===true};
  }
  try { settings = normalize(JSON.parse(localStorage.getItem(key)||'null') || defaults); } catch (_) {}
  const style = document.createElement('style');
  style.textContent = `
    @media screen {
      #write.ys-caret-active,#write.ys-caret-active * { caret-color:transparent !important; }
      #ys-insertion-caret { position:fixed;z-index:1000;pointer-events:none;background:var(--ys-caret-color,#285fa8);border-radius:1px;box-shadow:0 0 0 1px #ffffffb0; }
      #ys-insertion-caret[hidden] { display:none!important; }
      #ys-insertion-caret.ys-caret-blink { animation:ys-caret-blink 1.1s steps(1,end) infinite; }
      body.ys-caret-configured .CodeMirror-focused .CodeMirror-cursor { border-left:var(--ys-caret-width,3px) solid var(--ys-caret-color,#285fa8) !important;transform:scaleY(var(--ys-caret-scale,1.1));transform-origin:top; }
      body.ys-caret-steady .CodeMirror-focused .CodeMirror-cursor { visibility:visible !important; }
      body.ys-caret-configured:not(.ys-caret-steady) .CodeMirror-focused .CodeMirror-cursor { visibility:visible!important;animation:ys-caret-blink 1.1s steps(1,end) infinite; }
    }
    @keyframes ys-caret-blink { 0%,55%{opacity:1} 56%,100%{opacity:0} }
    #ys-typora-tools .ys-caret-panel label { display:flex;align-items:center;justify-content:space-between;gap:10px;margin:10px 0; }
    #ys-typora-tools .ys-caret-panel input[type=number] { width:72px;height:30px;border:1px solid #ccd6e4;border-radius:4px;padding:4px;font:inherit; }
    #ys-typora-tools .ys-caret-panel input[type=color] { width:72px;height:28px; }
    #ys-typora-tools .ys-caret-panel .ys-caret-actions { display:flex;justify-content:space-between;margin-top:12px; }
    @media print { #ys-insertion-caret { display:none!important; } }
  `;
  document.head.appendChild(style);
  const caret = document.createElement('div'); caret.id='ys-insertion-caret';caret.hidden=true;caret.setAttribute('aria-hidden','true');document.body.appendChild(caret);
  const button = document.createElement('button');button.type='button';button.textContent='光标';button.title='调整光标粗细、高度、颜色和闪烁';tools.querySelector('.ys-bar').appendChild(button);
  const panel = document.createElement('div');panel.className='ys-popup ys-caret-panel';panel.hidden=true;panel.setAttribute('aria-label','光标设置');tools.appendChild(panel);
  const title=document.createElement('div');title.className='ys-popup-title';title.textContent='光标设置';panel.appendChild(title);
  function field(text,type) { const label=document.createElement('label');label.textContent=text;const input=document.createElement('input');input.type=type;input.setAttribute('aria-label',text);label.appendChild(input);panel.appendChild(label);return input; }
  const width=field('粗细（px）','number');width.min='1';width.max='8';width.step='1';
  const height=field('高度（%）','number');height.min='80';height.max='160';height.step='10';
  const color=field('光标颜色','color'), blink=field('闪烁','checkbox');
  function reflect() {width.value=settings.width;height.value=settings.height;color.value=settings.color;blink.checked=settings.blink;}
  function configure(value) {
    settings=normalize(value);
    try {localStorage.setItem(key,JSON.stringify(settings));} catch (_) {}
    document.documentElement.style.setProperty('--ys-caret-color',settings.color);
    document.documentElement.style.setProperty('--ys-caret-width',settings.width+'px');
    document.documentElement.style.setProperty('--ys-caret-scale',String(settings.height/100));
    document.body.classList.toggle('ys-caret-configured',settings.enabled);
    document.body.classList.toggle('ys-caret-steady',settings.enabled&&!settings.blink);
    caret.classList.toggle('ys-caret-blink',settings.blink);reflect();schedule();
  }
  function show() {
    tools.querySelectorAll('.ys-popup').forEach(function (other) {if(other!==panel)other.hidden=true;});
    panel.hidden=!panel.hidden;reflect();
    panel.style.left=Math.max(8,Math.min(button.getBoundingClientRect().left,innerWidth-286))+'px';
    panel.style.top=(tools.getBoundingClientRect().height+8)+'px';
  }
  button.addEventListener('mousedown',function (event) {event.preventDefault();});button.addEventListener('click',show);
  function saveFields() {configure({enabled:true,width:width.value,height:height.value,color:color.value,blink:blink.checked});}
  [width,height,color,blink].forEach(function (input) {input.addEventListener('change',saveFields);});
  color.addEventListener('input',saveFields);
  const actions=document.createElement('div');actions.className='ys-caret-actions';panel.appendChild(actions);
  function action(label,handler) {const item=document.createElement('button');item.type='button';item.textContent=label;item.addEventListener('click',handler);actions.appendChild(item);}
  action('使用原生光标',function () {configure(Object.assign({},settings,{enabled:false}));panel.hidden=true;});
  action('完成',function () {saveFields();panel.hidden=true;});
  const hint=document.createElement('div');hint.className='ys-hint';hint.textContent='修改后自动保存，仅影响本机 Typora。';panel.appendChild(hint);
  function hideCaret() {caret.hidden=true;write.classList.remove('ys-caret-active');}
  function update() {
    raf=0;
    if(!settings.enabled||!api.isEditorView()||document.hidden||!document.hasFocus())return hideCaret();
    const editor=window.File&&window.File.editor,selection=window.getSelection();
    if(!editor||window.File.isLocked||editor.sourceView.inSourceMode||!selection||!selection.isCollapsed||!selection.rangeCount||!write.contains(selection.anchorNode))return hideCaret();
    const active=document.activeElement;
    if(active!==write&&!write.contains(active))return hideCaret();
    if(active&&/^(INPUT|TEXTAREA)$/.test(active.tagName))return hideCaret();
    const range=selection.getRangeAt(0);let rect=range.getBoundingClientRect();
    const element=selection.anchorNode.nodeType===1?selection.anchorNode:selection.anchorNode.parentElement;
    if(element.closest('.CodeMirror,.md-math-block,.md-htmlblock,input,textarea'))return hideCaret();
    const computed=getComputedStyle(element),line=parseFloat(computed.lineHeight)||parseFloat(computed.fontSize)*1.6||24;
    if(hintPosition&&hintPosition.file===window.File.filePath){
      const block=hintPosition.element.isConnected?hintPosition.element:hintPosition.cid&&editor.findElemById(hintPosition.cid)[0];
      if(block){const walker=document.createTreeWalker(block,4,{acceptNode:node=>node.parentElement.closest('.md-meta,.md-content,.md-blockmeta,.md-header-meta')?2:1});let left=hintPosition.offset,node;
        while((node=walker.nextNode())){const length=node.data.replace(/\u200b/g,'').length;if(left<=length){let offset=0;while(offset<node.data.length&&left>0){if(node.data[offset]!=='\u200b')left--;offset++;}const character=document.createRange();character.setStart(node,offset?offset-1:0);character.setEnd(node,Math.min(node.data.length,offset||1));const r=character.getBoundingClientRect();if(r.height)rect={left:offset?r.right:r.left,top:r.top,height:r.height};break;}left-=length;}
      }
    }
    if(!rect.height||rect.width>1) {
      // Inline HTML can put the native caret in a zero-width marker. Measure the
      // nearest visible character in this paragraph, never the whole document.
      const block=editor.getMarkElem(selection.anchorNode)[0]||element,walker=document.createTreeWalker(block,4,{acceptNode:node=>node.parentElement.closest('.md-meta,.md-content,.md-blockmeta,.md-header-meta')?2:1});
      let node,previous=null,next=null;
      while((node=walker.nextNode())) {
        for(let i=0;i<node.data.length;i++) {
          if(node.data[i]==='\u200b')continue;
          if(range.comparePoint(node,i+1)<=0)previous={node:node,offset:i};
          else {next={node:node,offset:i};break;}
        }
        if(next)break;
      }
      const near=previous||next;
      if(near){const character=document.createRange();character.setStart(near.node,near.offset);character.setEnd(near.node,near.offset+1);const r=character.getBoundingClientRect();if(r.height)rect={left:previous?r.right:r.left,top:r.top,height:r.height};}
      if(!rect.height){const r=element.getBoundingClientRect();rect={left:r.left+(parseFloat(computed.paddingLeft)||0),top:r.top+(parseFloat(computed.paddingTop)||0),height:line};}
    }
    const top=tools.getBoundingClientRect().bottom,bounds=write.getBoundingClientRect(),h=Math.max(8,rect.height*settings.height/100),y=rect.top-(h-rect.height)/2;
    if(y+h<top||y>innerHeight||rect.left<bounds.left-1||rect.left>bounds.right+1)return hideCaret();
    Object.assign(caret.style,{left:Math.min(innerWidth-settings.width,rect.left)+'px',top:Math.max(top,y)+'px',width:settings.width+'px',height:Math.min(h,innerHeight-Math.max(top,y))+'px'});
    caret.hidden=false;write.classList.add('ys-caret-active');
  }
  function schedule() {if(!raf)raf=requestAnimationFrame(update);}
  document.addEventListener('selectionchange',schedule);
  ['input','keyup','click','focusin','focusout'].forEach(function (name) {document.addEventListener(name,schedule,true);});
  document.addEventListener('mousedown',function () {hintPosition=null;},true);window.addEventListener('keydown',function () {hintPosition=null;},true);write.addEventListener('input',function () {hintPosition=null;},true);
  document.addEventListener('scroll',schedule,{capture:true,passive:true});window.addEventListener('resize',schedule,{passive:true});window.addEventListener('blur',function () {caret.hidden=true;write.classList.remove('ys-caret-active');});window.addEventListener('focus',schedule);
  document.addEventListener('mousedown',function (event) {if(!panel.contains(event.target)&&event.target!==button)panel.hidden=true;});
  window.addEventListener('keydown',function (event) {if(event.key==='Escape')panel.hidden=true;},true);
  tools.addEventListener('ys-editor-viewchange',function () {if(!api.isEditorView())panel.hidden=true;schedule();});tools.addEventListener('ys-page-widthchange',schedule);
  api.caret={get settings(){return Object.assign({},settings);},configure:configure,refresh:schedule,setHint:function(element,offset){hintPosition={element:element,cid:element.getAttribute('cid'),offset:offset,file:window.File.filePath};schedule();}};configure(settings);
}());
