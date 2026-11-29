/* Expose the existing native file sorter without moving or renaming files. */
(function () {
  'use strict';
  const api=window.YsTyporaEnhancements,editor=window.File&&window.File.editor,sidebar=document.getElementById('typora-sidebar'),content=document.getElementById('sidebar-content');
  if(!api||!editor||!editor.library||!sidebar||!content||api.fileSortReady)return;api.fileSortReady=true;
  const library=editor.library,key='ys.typora.file-sort.v1',choices=[['0','名称 · 自然升序'],['-3','名称 · 自然降序'],['1','名称 · A→Z'],['-1','名称 · Z→A'],['2','修改时间 · 旧→新'],['-2','修改时间 · 新→旧']];
  const style=document.createElement('style');style.textContent='#typora-sidebar .ys-file-sort-bar{display:none;flex:0 0 35px;align-items:center;padding:3px 10px;border-bottom:1px solid #dfe6f0;background:inherit}#typora-sidebar.active-tab-files .ys-file-sort-bar{display:flex}#typora-sidebar .ys-file-sort{width:100%;height:28px;padding:3px 6px;border:1px solid #d7dfeb;border-radius:4px;background:var(--side-bar-bg-color,#eef2f8);color:var(--text-color,#334155);font:12px "Segoe UI","Microsoft YaHei",sans-serif}#typora-sidebar.active-tab-files #file-library{flex:1;min-height:0;height:auto!important}';document.head.appendChild(style);
  const select=document.createElement('select');select.className='ys-file-sort file-action-item';select.title='文件排序：名称、修改时间及升降序';select.setAttribute('aria-label','文件排序');
  choices.forEach(item=>{const option=document.createElement('option');option.value=item[0];option.textContent=item[1];select.appendChild(option);});
  const row=document.createElement('div');row.className='ys-file-sort-bar';row.appendChild(select);content.insertBefore(row,content.firstChild);
  // Typora 0.9.96 rebuilds a saved file's name from the sidebar label's
  // textContent, including template whitespace. Use its real path component
  // before native insertion so saving preserves the chosen order and row size.
  if(library.fileList&&library.fileList.appendItemToView){
    const append=library.fileList.appendItemToView;
    library.fileList.appendItemToView=function(item){
      if(item&&typeof item.path==='string'){
        const name=item.path.split(/[\\/]/).pop();if(name)item.name=name;
      }
      return append.apply(this,arguments);
    };
  }
  const original=library.setSortType;library.setSortType=function(value){const result=original.apply(this,arguments);select.value=String(this.sortType);try{localStorage.setItem(key,String(this.sortType));}catch(_){}return result;};
  select.addEventListener('mousedown',event=>event.stopPropagation());select.addEventListener('click',event=>event.stopPropagation());select.addEventListener('change',()=>library.setSortType(Number(select.value)));
  ['keydown','keyup','keypress'].forEach(name=>select.addEventListener(name,event=>{if(!(event.ctrlKey||event.metaKey)||/^[acvxyz]$/i.test(event.key||''))event.stopPropagation();}));
  let value=0;try{const stored=localStorage.getItem(key);if(choices.some(item=>item[0]===stored))value=Number(stored);}catch(_){}
  library.setSortType(value);api.fileSort={set:value=>library.setSortType(value),get value(){return library.sortType;}};
}());
