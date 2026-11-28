/* Portable numbering styles while retaining native Markdown list editing. */
(function () {
  'use strict';
  const api=window.YsTyporaEnhancements,write=document.getElementById('write'),tools=document.getElementById('ys-typora-tools');
  if(!api||!write||!tools||api.listsReady)return;api.listsReady=true;
  const styles=[['decimal','1. 2. 3.'],['decimal-paren','1) 2) 3)'],['lower-alpha','a. b. c.'],['upper-alpha','A. B. C.'],['lower-roman','i. ii. iii.'],['upper-roman','I. II. III.'],['chinese','一、二、三、'],['outline','1 / 1.1 / 1.1.1']],key='ys.typora.numbering.v1';
  let last='decimal',context=null,raf=0,activeRoot=null,listObserver=null,structureRaf=0;
  try{const value=localStorage.getItem(key);if(styles.some(item=>item[0]===value))last=value;}catch(_){}
  function valid(value){return styles.some(item=>item[0]===value);}
  let css='ol[data-ys-numbering]{list-style:none!important;counter-reset:ys-list var(--ys-list-start,0)}ol[data-ys-numbering]>li{position:relative;counter-increment:ys-list;list-style:none!important}ol[data-ys-numbering]>li::before{display:block!important;position:absolute;right:calc(100% + .45em);white-space:nowrap;color:inherit;font-weight:inherit;opacity:1;visibility:visible;pointer-events:none}';
  styles.forEach(item=>{if(item[0]==='outline')return;const type=item[0]==='decimal-paren'?'decimal':item[0]==='chinese'?'cjk-ideographic':item[0],suffix=item[0]==='decimal-paren'?')':item[0]==='chinese'?'、':'.';css+='ol[data-ys-numbering="'+item[0]+'"]>li::before{content:counter(ys-list,'+type+') "'+suffix+'"}';});
  css+='ol[data-ys-numbering="outline"]{counter-reset:ys-outline var(--ys-list-start,0);padding-left:3em}ol[data-ys-numbering="outline"]>li{counter-increment:ys-outline}ol[data-ys-numbering="outline"]>li::before{content:counters(ys-outline,".") "."}';
  const style=document.createElement('style');style.textContent=css+'#ys-typora-tools .ys-number-style{width:142px}#ys-typora-tools .ys-number-start{width:100%;height:32px;padding:5px;border:1px solid #cbd5e1;border-radius:4px;margin:8px 0}';document.head.appendChild(style);
  const select=document.createElement('select');select.className='ys-number-style';select.title='有序列表编号样式';select.setAttribute('aria-label','编号样式');
  styles.concat([['start','起始编号…'],['reset','恢复默认编号']]).forEach(item=>{const option=document.createElement('option');option.value=item[0];option.textContent=item[1];select.appendChild(option);});select.value=last;
  const main=tools.querySelector('button[title="有序列表"]');if(main)main.insertAdjacentElement('afterend',select);else tools.querySelector('.ys-bar').appendChild(select);
  const panel=document.createElement('div');panel.className='ys-popup ys-number-panel';panel.hidden=true;panel.setAttribute('aria-label','起始编号设置');
  const label=document.createElement('label');label.textContent='起始编号';panel.appendChild(label);const startInput=document.createElement('input');startInput.type='number';startInput.min='1';startInput.max='9999';startInput.className='ys-number-start';startInput.setAttribute('aria-label','起始编号');label.appendChild(startInput);
  const applyButton=document.createElement('button');applyButton.type='button';applyButton.textContent='应用起始编号';panel.appendChild(applyButton);tools.appendChild(panel);
  function current(){const selection=window.getSelection();let node=selection&&selection.anchorNode;if(node&&node.nodeType!==1)node=node.parentElement;return node&&write.contains(node)&&node.closest('ol');}
  function remember(){const selection=window.getSelection();context={list:current(),range:selection&&selection.rangeCount?selection.getRangeAt(0).cloneRange():null};}
  function read(list){
    if(!list)return null;
    const markers=Array.from(list.querySelectorAll('[data-ys-list-style]'));
    const marker=markers.find(element=>element.closest('ol')===list);
    if(marker){const type=marker.getAttribute('data-ys-list-style'),start=Math.max(1,Math.min(9999,Number(marker.getAttribute('data-ys-list-start'))||1));if(valid(type))return {type:type,start:start};}
    // Typora's expanded HTML editing representation may omit data attributes.
    // Read the existing native node text instead of depending on that preview.
    for(const item of Array.from(list.children).slice(0,32)){
      const element=paragraph(item),node=element&&window.File.editor.findNodeByElem(window.$(element)),source=node&&node.get('text')||'',type=/data-ys-list-style=["']([^"']+)["']/.exec(source),start=/data-ys-list-start=["'](\d+)["']/.exec(source);
      if(type&&valid(type[1]))return {type:type[1],start:Math.max(1,Math.min(9999,Number(start&&start[1])||1))};
    }
    return null;
  }
  function render(list,inherited){
    if(!list||!list.isConnected)return;
    if(!inherited){const parent=list.parentElement&&list.parentElement.closest('ol');if(parent&&parent.getAttribute('data-ys-numbering')==='outline')inherited={type:'outline',start:1};}
    const config=read(list)||(inherited&&inherited.type==='outline'?{type:'outline',start:1}:null);
    if(config){list.setAttribute('data-ys-numbering',config.type);list.style.setProperty('--ys-list-start',String(config.start-1));}
    else{list.removeAttribute('data-ys-numbering');list.style.removeProperty('--ys-list-start');}
    Array.from(list.children).forEach(item=>Array.from(item.querySelectorAll('ol')).filter(child=>child.parentElement.closest('ol')===list).forEach(child=>render(child,config)));
  }
  function paragraph(item){return Array.from(item.querySelectorAll('[cid]')).find(element=>element.closest('li')===item&&!element.querySelector('[cid]'))||item;}
  function wrap(source,type,start,reset){
    const match=/<span\b(?=[^>]*\bdata-ys-list-style\s*=)[^>]*>/i.exec(source),container=document.createElement('div');container.innerHTML=(match?match[0]:'<span>')+'</span>';const span=container.firstElementChild;
    if(reset){span.removeAttribute('data-ys-list-style');span.removeAttribute('data-ys-list-start');}
    else{span.setAttribute('data-ys-list-style',type);span.setAttribute('data-ys-list-start',String(start));}
    const opening=span.outerHTML.replace(/<\/span>$/,'');return match?source.slice(0,match.index)+opening+source.slice(match.index+match[0].length):reset?source:opening+source+'</span>';
  }
  function apply(list,type,start,options){
    if(!list||!list.isConnected||!valid(type))throw new Error('请先点击要设置的有序列表');
    start=Math.max(1,Math.min(9999,Math.round(Number(start)||1)));
    const changes=Array.from(list.children).filter(item=>item.tagName==='LI').map(item=>({element:paragraph(item),transform:source=>wrap(source,type,start,options&&options.reset)}));
    const id=list.getAttribute('cid'),changed=api.updateTextNodes(changes,options),live=id&&window.File.editor.findElemById(id)[0]||list;render(live);last=type;select.value=type;try{localStorage.setItem(key,type);}catch(_){}return changed;
  }
  function restoreRange(){const editor=window.File.editor;editor.writingArea.focus();if(context&&context.range){const selection=window.getSelection();selection.removeAllRanges();selection.addRange(context.range);}}
  function choose(type){
    if(!api.isEditorView()||window.File.isLocked)return;
    let list=context&&context.list&&context.list.isConnected?context.list:current();
    if(list){try{apply(list,type,(read(list)||{}).start||Number(list.getAttribute('start'))||1);api.notify('已设置编号样式 · Ctrl+Z 撤销');}catch(error){api.notify(error.message);}return;}
    try{restoreRange();window.File.editor.stylize.toggleIndent('ol');list=current();if(list){apply(list,type,1,{appendToPrevious:true});api.notify('已设置有序列表 · Ctrl+Z 撤销');}else api.notify('请先点击正文或有序列表');}catch(error){api.notify(error.message||'请先点击正文');}
  }
  select.addEventListener('mousedown',remember);select.addEventListener('focus',()=>{if(!context)remember();});
  select.addEventListener('change',()=>{
    const value=select.value;select.value=last;
    if(value==='start'){
      const list=context&&context.list||current();if(!list)return api.notify('请先点击要设置的有序列表');
      context.list=list;startInput.value=(read(list)||{}).start||list.getAttribute('start')||1;tools.querySelectorAll('.ys-popup').forEach(other=>{if(other!==panel)other.hidden=true;});panel.hidden=false;
      panel.style.left=Math.max(8,Math.min(select.getBoundingClientRect().left,innerWidth-286))+'px';panel.style.top=(tools.getBoundingClientRect().height+8)+'px';startInput.focus();startInput.select();
    }else if(value==='reset'){try{apply(context&&context.list||current(),'decimal',1,{reset:true});api.notify('已恢复默认编号 · Ctrl+Z 撤销');}catch(error){api.notify(error.message);}}
    else choose(value);
  });
  function setStart(){try{const list=context&&context.list;apply(list,(read(list)||{}).type||last,startInput.value);panel.hidden=true;api.notify('已设置起始编号 · Ctrl+Z 撤销');}catch(error){api.notify(error.message);}}
  applyButton.addEventListener('click',setStart);startInput.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();setStart();}});
  if(main)main.addEventListener('click',()=>{requestAnimationFrame(()=>{const list=current();if(list&&last!=='decimal')try{apply(list,last,1,{appendToPrevious:true});}catch(error){api.notify(error.message);}});});
  function watch(list){
    let root=list;while(root&&root.parentElement&&root.parentElement.closest('ol'))root=root.parentElement.closest('ol');
    if(root===activeRoot)return;if(listObserver)listObserver.disconnect();activeRoot=root;
    if(!root)return;
    listObserver=new MutationObserver(records=>{
      const structural=records.some(record=>Array.from(record.addedNodes).concat(Array.from(record.removedNodes)).some(node=>node.nodeType===1&&(/^(OL|LI)$/.test(node.tagName)||node.querySelector('ol,li'))));
      if(structural&&!structureRaf)structureRaf=requestAnimationFrame(()=>{structureRaf=0;if(activeRoot)render(activeRoot);});
    });listObserver.observe(root,{childList:true,subtree:true});
  }
  function refresh(){if(raf)return;raf=requestAnimationFrame(()=>{raf=0;const list=current();watch(list);if(list)select.value=list.getAttribute('data-ys-numbering')||last;});}
  write.addEventListener('input',refresh);document.addEventListener('selectionchange',refresh);
  window.addEventListener('keyup',event=>{if((event.ctrlKey||event.metaKey)&&/^[zy]$/i.test(event.key))write.querySelectorAll(':scope > ol, :scope > blockquote > ol').forEach(list=>render(list));});
  new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===1){if(node.tagName==='OL')render(node);else node.querySelectorAll('ol').forEach(list=>render(list));}}))).observe(write,{childList:true});
  document.addEventListener('mousedown',event=>{if(!panel.contains(event.target)&&event.target!==select)panel.hidden=true;if(!tools.contains(event.target))context=null;});window.addEventListener('keydown',event=>{if(event.key==='Escape')panel.hidden=true;},true);
  tools.addEventListener('ys-editor-viewchange',()=>{if(!api.isEditorView()){panel.hidden=true;context=null;}});
  function exportHTML(html){
    if(typeof html!=='string'||html.indexOf('data-ys-list-style')<0)return html;
    const stack=[],lists=[];let match;const tokens=/<ol\b[^>]*>|<\/ol\s*>|<span\b[^>]*data-ys-list-style\s*=[^>]*>/gi;
    while((match=tokens.exec(html))){const token=match[0];if(/^<ol\b/i.test(token)){const list={index:match.index,tag:token,parent:stack[stack.length-1]};lists.push(list);stack.push(list);}else if(/^<\/ol/i.test(token))stack.pop();else if(stack.length){const type=/data-ys-list-style=["']([^"']+)["']/.exec(token),start=/data-ys-list-start=["'](\d+)["']/.exec(token),list=stack[stack.length-1];if(!list.config&&type&&valid(type[1]))list.config={type:type[1],start:Math.max(1,Math.min(9999,Number(start&&start[1])||1))};}}
    lists.forEach(list=>{if(!list.config&&list.parent&&list.parent.config&&list.parent.config.type==='outline')list.config={type:'outline',start:1};});
    lists.slice().reverse().forEach(list=>{if(!list.config)return;const config=list.config,addition=' data-ys-numbering="'+config.type+'"',seed='--ys-list-start:'+(config.start-1);
      let tag=list.tag.replace(/>$/,addition+'>');tag=/\bstyle=["']/i.test(tag)?tag.replace(/\bstyle=(["'])([\s\S]*?)\1/i,(_,quote,value)=>'style='+quote+value+';'+seed+quote):tag.replace(/>$/,' style="'+seed+'">');html=html.slice(0,list.index)+tag+html.slice(list.index+list.tag.length);
    });return '<style>'+css+'</style>'+html;
  }
  const exports=window.File.editor.export;if(exports&&exports.exportCollection){const original=exports.exportCollection;exports.exportCollection=function(){return exportHTML(original.apply(this,arguments));};}
  write.querySelectorAll(':scope > ol, :scope > blockquote > ol').forEach(list=>render(list));api.lists={apply:apply,render:render,exportHTML:exportHTML};
}());
