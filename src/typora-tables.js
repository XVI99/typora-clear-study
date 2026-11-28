/* Native Markdown tables with portable inline size metadata and atomic undo. */
(function () {
  'use strict';
  const api=window.YsTyporaEnhancements,write=document.getElementById('write'),tools=document.getElementById('ys-typora-tools');
  if(!api||!write||!tools||api.tablesReady)return;api.tablesReady=true;
  const editor=()=>window.File&&window.File.editor, marker='[data-ys-table-cell="1"]', layouts=new WeakMap();
  let active=null,watcher=null,raf=0,drag=null;
  const style=document.createElement('style');style.textContent=`
    #write table[data-ys-sized] { table-layout:fixed; }
    #write table[data-ys-sized] th,#write table[data-ys-sized] td { overflow-wrap:anywhere;word-break:break-word; }
    #write ${marker} { max-width:100%; }
    #write.ys-table-column,#write.ys-table-column * { cursor:col-resize!important; }
    #write.ys-table-row,#write.ys-table-row * { cursor:row-resize!important; }
    #ys-typora-tools .ys-table-guide { position:fixed;pointer-events:none;z-index:1007;background:#377bd1; }
    #ys-typora-tools .ys-table-measure { position:fixed;pointer-events:none;z-index:1008;background:#24466e;color:#fff;border-radius:4px;padding:4px 7px;font-size:12px;white-space:nowrap; }
  `;document.head.appendChild(style);
  const guide=document.createElement('div');guide.className='ys-table-guide';guide.hidden=true;
  const measure=document.createElement('div');measure.className='ys-table-measure';measure.hidden=true;tools.appendChild(guide);tools.appendChild(measure);
  function writable(){const ed=editor();return api.isEditorView()&&ed&&!window.File.isLocked&&!ed.sourceView.inSourceMode&&write.getAttribute('contenteditable')!=='false';}
  function firstRow(table){return table.rows&&table.rows[0];}
  function ownSpan(cell){return cell&&cell.querySelector(marker);}
  function sizeOf(cell,name){
    const span=ownSpan(cell);let value=span&&Number(span.getAttribute('data-ys-table-'+name));
    if(!value){const element=cell&&cell.querySelector('.td-span[cid]'),node=element&&editor().findNodeByElem(window.$(element)),source=node&&node.get('text')||'',match=new RegExp('data-ys-table-'+name+'=["\'](\\d+)["\']').exec(source);value=match&&Number(match[1]);}
    return Number.isFinite(value)&&value>=24&&value<=4096?value:0;
  }
  function applyLayout(table){
    if(!table||!table.isConnected||!firstRow(table))return;
    const cells=Array.from(firstRow(table).cells),widths=cells.map(cell=>sizeOf(cell,'width'));
    let state=layouts.get(table);
    if(!widths.some(Boolean)){
      if(state){state.group.remove();table.style.width=state.width;table.style.tableLayout=state.layout;table.style.maxWidth=state.maxWidth;table.style.display=state.display;table.removeAttribute('data-ys-sized');layouts.delete(table);}return;
    }
    const nativeWidths=cells.map(cell=>cell.getBoundingClientRect().width);
    widths.forEach((value,index)=>{if(!value)widths[index]=Math.max(64,nativeWidths[index]);});
    if(!state){state={width:table.style.width,layout:table.style.tableLayout,maxWidth:table.style.maxWidth,display:table.style.display,group:document.createElement('colgroup')};state.group.setAttribute('data-ys-table-cols','1');layouts.set(table,state);}
    if(state.group.parentElement!==table)table.insertBefore(state.group,table.firstChild);
    const parent=table.parentElement,computed=getComputedStyle(parent),available=Math.max(64,parent.clientWidth-parseFloat(computed.paddingLeft||0)-parseFloat(computed.paddingRight||0));
    const total=widths.reduce((a,b)=>a+b,0),ratio=Math.min(1,available/total),signature=widths.join(',')+':'+Math.round(available);
    if(state.signature===signature&&state.group.children.length===widths.length)return;
    state.signature=signature;state.group.textContent='';widths.forEach(width=>{const col=document.createElement('col');col.style.width=(width*ratio)+'px';state.group.appendChild(col);});
    table.style.display='table';table.style.tableLayout='fixed';table.style.maxWidth='100%';table.style.width=Math.min(total,available)+'px';table.setAttribute('data-ys-sized','1');
  }
  function schedule(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;if(active)applyLayout(active);});}
  function select(table){
    if(active===table)return;
    if(watcher)watcher.disconnect();active=table;
    if(table){applyLayout(table);watcher=new MutationObserver(records=>{
      if(records.some(record=>Array.from(record.addedNodes).concat(Array.from(record.removedNodes)).some(node=>node.nodeType===1)))schedule();
    });watcher.observe(table,{childList:true,subtree:true});}
  }
  function hide(){guide.hidden=true;measure.hidden=true;write.classList.remove('ys-table-column','ys-table-row');}
  function hit(event){
    if(!writable()||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return null;
    const cell=event.target.closest&&event.target.closest('th,td'),table=cell&&cell.closest('table.md-table');
    if(!table||!write.contains(table)||cell.colSpan!==1||cell.rowSpan!==1)return null;
    const rect=cell.getBoundingClientRect(),row=cell.parentElement,index=cell.cellIndex;
    const right=Math.abs(event.clientX-rect.right),bottom=Math.abs(event.clientY-rect.bottom),left=Math.abs(event.clientX-rect.left),top=Math.abs(event.clientY-rect.top);
    if(Math.min(right,left)<=5&&Math.min(right,left)<=Math.min(bottom,top)){
      const column=right<=left?index:index-1;if(column<0)return null;return {table:table,kind:'column',index:column};
    }
    if(Math.min(bottom,top)<=5){const r=bottom<=top?row.rowIndex:row.rowIndex-1;if(r<0)return null;return {table:table,kind:'row',index:r};}
    return null;
  }
  function line(info,value){
    const table=info.table.getBoundingClientRect(),edge=info.kind==='column'?firstRow(info.table).cells[info.index].getBoundingClientRect():info.table.rows[info.index].getBoundingClientRect();
    const vertical=info.kind==='column',position=vertical?edge.left+(value||edge.width):edge.top+(value||edge.height),top=Math.max(tools.getBoundingClientRect().bottom,table.top);
    Object.assign(guide.style,vertical?{left:(position-1)+'px',top:top+'px',width:'2px',height:Math.max(0,Math.min(innerHeight,table.bottom)-top)+'px'}:{left:table.left+'px',top:(position-1)+'px',width:table.width+'px',height:'2px'});
    guide.hidden=false;write.classList.toggle('ys-table-column',vertical);write.classList.toggle('ys-table-row',!vertical);
    measure.textContent=(vertical?'列宽 ':'最小行高 ')+Math.round(value||(vertical?edge.width:edge.height))+' px'+(drag?'':' · 双击边线恢复自动大小');
    measure.style.left=Math.max(8,Math.min(vertical?position+8:table.right-220,innerWidth-245))+'px';measure.style.top=Math.max(top+6,Math.min(vertical?edge.top:position+6,innerHeight-36))+'px';measure.hidden=false;
  }
  function cellElement(cell){const element=cell&&cell.querySelector('.td-span[cid],[mdtype="table_cell"][cid]');if(!element)throw new Error('请使用普通 Markdown 表格');return element;}
  function transform(source,dimensions,padding,reset){
    const match=/<span\b(?=[^>]*\bdata-ys-table-cell\s*=\s*["']1["'])[^>]*>/i.exec(source),container=document.createElement('div');
    container.innerHTML=(match?match[0]:'<span>')+'</span>';const span=container.firstElementChild;
    if(reset){['data-ys-table-cell','data-ys-table-width','data-ys-table-height'].forEach(name=>span.removeAttribute(name));['display','width','min-height','max-width','overflow-wrap','white-space','vertical-align'].forEach(name=>span.style.removeProperty(name));if(!span.getAttribute('style'))span.removeAttribute('style');}
    else{
      span.setAttribute('data-ys-table-cell','1');span.style.display='inline-block';span.style.maxWidth='100%';span.style.overflowWrap='anywhere';span.style.whiteSpace='normal';span.style.verticalAlign='top';
      if(dimensions.width){span.setAttribute('data-ys-table-width',String(Math.round(dimensions.width)));span.style.width=Math.max(20,Math.round(dimensions.width-padding.x))+'px';}
      if(dimensions.height){span.setAttribute('data-ys-table-height',String(Math.round(dimensions.height)));span.style.minHeight=Math.max(1,Math.round(dimensions.height-padding.y))+'px';}
    }
    const opening=span.outerHTML.replace(/<\/span>$/,'');
    return match?source.slice(0,match.index)+opening+source.slice(match.index+match[0].length):opening+source+'</span>';
  }
  function padding(cell){const css=getComputedStyle(cell);return {x:(parseFloat(css.paddingLeft)||0)+(parseFloat(css.paddingRight)||0)+(parseFloat(css.borderLeftWidth)||0)+(parseFloat(css.borderRightWidth)||0),y:(parseFloat(css.paddingTop)||0)+(parseFloat(css.paddingBottom)||0)+(parseFloat(css.borderTopWidth)||0)+(parseFloat(css.borderBottomWidth)||0)};}
  function commit(info,widths,height){
    if(!writable()||!info.table.isConnected)return false;
    const cells=info.kind==='column'?Array.from(firstRow(info.table).cells):[info.table.rows[info.index].cells[0]];
    const changes=cells.map((cell,index)=>({element:cellElement(cell),transform:source=>transform(source,info.kind==='column'?{width:widths[index]}:{height:height},padding(cell),false)}));
    const changed=api.updateTextNodes(changes);applyLayout(info.table);return changed;
  }
  function reset(table){
    if(!writable()||!table)return false;
    const changes=Array.from(table.querySelectorAll('.td-span[cid]')).filter(element=>element.querySelector(marker)||(editor().findNodeByElem(window.$(element)).get('text')||'').indexOf('data-ys-table-cell')>=0).map(element=>({element:element,transform:source=>transform(source,{}, {x:0,y:0},true)}));
    const changed=api.updateTextNodes(changes);applyLayout(table);return changed;
  }
  function cancel(){
    if(drag){document.removeEventListener('mousemove',drag.move,true);document.removeEventListener('mouseup',drag.end,true);drag=null;}hide();
  }
  write.addEventListener('mousemove',event=>{if(drag)return;const info=hit(event);if(info){select(info.table);line(info);}else hide();},{passive:true});
  write.addEventListener('mouseleave',()=>{if(!drag)hide();});
  write.addEventListener('mousedown',event=>{
    if(event.button!==0)return;const info=hit(event);if(!info)return;
    event.preventDefault();event.stopImmediatePropagation();select(info.table);
    const widths=Array.from(firstRow(info.table).cells).map(cell=>cell.getBoundingClientRect().width),start=info.kind==='column'?widths[info.index]:info.table.rows[info.index].getBoundingClientRect().height,origin=info.kind==='column'?event.clientX:event.clientY,file=window.File.filePath;
    let value=start;
    const move=moveEvent=>{const delta=(info.kind==='column'?moveEvent.clientX:moveEvent.clientY)-origin;const max=info.kind==='column'&&info.index<widths.length-1?widths[info.index]+widths[info.index+1]-64:4096;value=Math.round(Math.max(info.kind==='column'?64:28,Math.min(max,start+delta)));line(info,value);};
    const end=()=>{document.removeEventListener('mousemove',move,true);document.removeEventListener('mouseup',end,true);drag=null;hide();if(window.File.filePath!==file||!writable()||Math.abs(value-start)<2)return;
      if(info.kind==='column'){if(info.index<widths.length-1)widths[info.index+1]+=start-value;widths[info.index]=value;}
      try{if(commit(info,widths,value))api.notify((info.kind==='column'?'已保存列宽':'已保存最小行高')+' · Ctrl+Z 撤销');}catch(error){api.notify(error.message||'表格已变化，请重新拖动');}
    };
    drag={move:move,end:end};document.addEventListener('mousemove',move,true);document.addEventListener('mouseup',end,true);line(info,start);
  },true);
  write.addEventListener('dblclick',event=>{const info=hit(event);if(!info)return;event.preventDefault();event.stopImmediatePropagation();cancel();try{if(reset(info.table))api.notify('已恢复本表的自动尺寸 · Ctrl+Z 撤销');}catch(error){api.notify(error.message);}},true);
  document.addEventListener('click',event=>{const table=event.target.closest&&event.target.closest('#write table.md-table');if(!tools.contains(event.target))select(table);});
  document.addEventListener('scroll',()=>{if(!drag)hide();},{capture:true,passive:true});window.addEventListener('resize',()=>{cancel();write.querySelectorAll('table[data-ys-sized]').forEach(applyLayout);},{passive:true});window.addEventListener('blur',cancel);
  window.addEventListener('keydown',event=>{if(event.key==='Escape')cancel();else if(!drag)hide();});
  window.addEventListener('keyup',event=>{if((event.ctrlKey||event.metaKey)&&/^[zy]$/i.test(event.key))write.querySelectorAll('table.md-table').forEach(applyLayout);});
  tools.addEventListener('ys-page-widthchange',()=>{cancel();write.querySelectorAll('table[data-ys-sized]').forEach(applyLayout);});tools.addEventListener('ys-editor-viewchange',()=>{cancel();if(!api.isEditorView())select(null);});
  new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType!==1)return;if(node.matches('table.md-table'))applyLayout(node);else node.querySelectorAll('table.md-table').forEach(applyLayout);}))).observe(write,{childList:true});
  function exportSized(html){
    if(typeof html!=='string'||html.indexOf('data-ys-table-width')<0)return html;
    return html.replace(/<table\b[^>]*>[\s\S]*?<\/table>/gi,table=>{
      const first=/<tr\b[^>]*>([\s\S]*?)<\/tr>/i.exec(table);if(!first)return table;
      const cells=first[1].match(/<th\b[\s\S]*?<\/th>/gi)||[],widths=cells.map(cell=>{const found=/data-ys-table-width=["'](\d+)["']/.exec(cell);return found?Number(found[1]):0;});
      if(!widths.length||widths.some(width=>width<24||width>4096))return table;
      const total=widths.reduce((a,b)=>a+b,0),group='<colgroup>'+widths.map(width=>'<col style="width:'+width+'px">').join('')+'</colgroup>';
      return table.replace(/^<table\b[^>]*>/i,opening=>{
        const css='table-layout:fixed;width:'+total+'px;max-width:100%';
        return (opening.match(/\bstyle=["']/i)?opening.replace(/\bstyle=(["'])([\s\S]*?)\1/i,(_,quote,value)=>'style='+quote+value+';'+css+quote):opening.replace(/>$/,' style="'+css+'">'))+group;
      });
    });
  }
  const exports=editor()&&editor().export;
  if(exports&&exports.exportCollection){const original=exports.exportCollection;exports.exportCollection=function(){return exportSized(original.apply(this,arguments));};}
  write.querySelectorAll('table.md-table').forEach(applyLayout);
  api.tables={apply:applyLayout,commit:commit,reset:reset,exportHTML:exportSized};
}());
