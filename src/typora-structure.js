/* Local document tools: headings, image sizing and slash insertion. */
(function () {
  'use strict';
  const api = window.YsTyporaEnhancements;
  if (!api || api.structureReady) return;
  const write = document.getElementById('write'), tools = document.getElementById('ys-typora-tools');
  if (!write || !tools) return;
  api.structureReady = true;
  const bar = tools.querySelector('.ys-bar');
  const ed = function () { return window.File && window.File.editor; };
  const notify = function (text) { api.notify(text); };
  const sourceMode = function () { return ed().sourceView && ed().sourceView.inSourceMode; };
  const writable = function () { return api.isEditorView() && !window.File.isLocked && write.getAttribute('contenteditable') !== 'false' && !sourceMode(); };
  function plain(node) {
    const clone = node.cloneNode(true);
    clone.querySelectorAll('.md-meta,.md-content,.md-blockmeta,.md-header-meta').forEach(function (item) { item.remove(); });
    return clone.textContent.replace(/\u200b/g, '');
  }
  function button(label, title, action) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.title = title;
    b.addEventListener('mousedown', function (event) { event.preventDefault(); });
    b.addEventListener('click', action); return b;
  }
  const style = document.createElement('style');
  style.textContent = `
    @media screen {
      body.ys-toolbar-ready:not(.megamenu-opened):not(.show-preference-panel) #write { margin-top:calc(var(--ys-tools-bottom,49px) + 6px) !important; }
      body.ys-toolbar-ready:not(.megamenu-opened):not(.show-preference-panel) #typora-sidebar { top:calc(var(--ys-tools-bottom,49px) + 2px) !important; }
      #write [data-ys-fold-hidden] { display:none !important; }
      #write > h1::before,#write > h2::before,#write > h3::before,#write > h4::before,#write > h5::before,#write > h6::before,
      #write > p[mdlike^="h"]:not([mdlike="hr"])::before { content:'▾';display:block;position:absolute;left:-29px;top:calc(50% - 13px);width:24px;height:25px;padding:0;border:1px solid #dce5f0;border-radius:4px;background:#f5f8fc;color:#71839c;font:22px/23px 'Segoe UI',sans-serif;text-align:center;float:none;opacity:1;transform:none;cursor:pointer;user-select:none; }
      #write > [data-ys-folded]::before { content:'▸' !important;color:#3267ab !important; }
    }
    #ys-typora-tools .ys-bar { flex-wrap:wrap;height:auto;min-height:49px;overflow:visible; }
    #ys-typora-tools .ys-image-box { position:fixed;z-index:1003;border:2px solid #4383d8;pointer-events:none;box-sizing:border-box; }
    #ys-typora-tools .ys-image-box.ys-dragging { background:#4383d814;border-style:dashed; }
    #ys-typora-tools .ys-image-handle { pointer-events:auto;position:absolute;width:11px;height:11px;min-width:0;padding:0;border:1px solid #3978c7;background:#fff;border-radius:2px; }
    #ys-typora-tools .ys-image-handle[data-corner=nw] { left:-7px;top:-7px;cursor:nwse-resize; }
    #ys-typora-tools .ys-image-handle[data-corner=ne] { right:-7px;top:-7px;cursor:nesw-resize; }
    #ys-typora-tools .ys-image-handle[data-corner=sw] { left:-7px;bottom:-7px;cursor:nesw-resize; }
    #ys-typora-tools .ys-image-handle[data-corner=se] { right:-7px;bottom:-7px;cursor:nwse-resize; }
    #ys-typora-tools .ys-image-bar { position:fixed;z-index:1004;display:flex;flex-wrap:wrap;max-width:calc(100vw - 16px);align-items:center;gap:6px;padding:5px 8px;border:1px solid #dbe4ef;border-radius:7px;background:#fff;box-shadow:0 4px 18px #223b6720;font-size:12px; }
    #ys-typora-tools .ys-image-bar input { width:66px;height:28px;padding:3px 5px;border:1px solid #dce3ed;border-radius:4px;font:inherit; }
    #ys-typora-tools .ys-image-bar button { height:28px;line-height:18px;padding:4px;min-width:28px;font-size:12px; }
    #ys-typora-tools .ys-image-height { color:#8290a2; }
    #ys-typora-tools .ys-slash { position:fixed;z-index:1005;width:292px;max-width:calc(100vw - 16px);max-height:min(360px,calc(100vh - var(--ys-tools-bottom,49px) - 16px));overflow:auto;padding:7px;background:#fff;border:1px solid #dce4ef;border-radius:9px;box-shadow:0 8px 30px #223b6728; }
    #ys-typora-tools .ys-slash-title { padding:5px 7px;color:#8190a4;font-size:11px; }
    #ys-typora-tools .ys-slash button { display:flex;justify-content:space-between;align-items:center;width:100%;height:35px;text-align:left;font-size:13px; }
    #ys-typora-tools .ys-slash button.ys-active { background:#eaf1fc;color:#285fa8; }
    #ys-typora-tools .ys-slash small { font-size:11px;color:#8794a5; }
    @media print { #ys-typora-tools { display:none!important; } }
  `;
  document.head.appendChild(style);
  function measureBar() {
    let top=0;
    [document.getElementById('top-titlebar'),document.querySelector('body > header')].forEach(function (element) {
      if (!element || getComputedStyle(element).display==='none') return;
      const rect=element.getBoundingClientRect();
      if (rect.height>0) top=Math.max(top,Math.max(0,rect.bottom));
    });
    const height=tools.getBoundingClientRect().height;
    document.documentElement.style.setProperty('--ys-tools-top',Math.round(top)+'px');
    document.documentElement.style.setProperty('--ys-tools-height',height+'px');
    document.documentElement.style.setProperty('--ys-tools-bottom',Math.round(top+height)+'px');
  }
  if (window.ResizeObserver) {
    const observer=new ResizeObserver(measureBar); observer.observe(bar);
    [document.getElementById('top-titlebar'),document.querySelector('body > header')].forEach(function (element) { if (element) observer.observe(element); });
  }
  window.addEventListener('resize',measureBar,{passive:true});

  // Folding changes only view attributes. The Markdown and native document model stay intact.
  const folded = new Set(); let documentKey, nodeMap, foldTimer;
  function ensureDocument() {
    const key = window.File.filePath || '';
    if (key !== documentKey || ed().nodeMap !== nodeMap) {
      documentKey = key; nodeMap = ed().nodeMap; folded.clear();
      Array.from(write.children).forEach(function (block) { block.removeAttribute('data-ys-fold-hidden'); block.removeAttribute('data-ys-folded'); });
      hideImage(); closeSlash();
    }
  }
  function levelOf(block) {
    if (/^H[1-6]$/.test(block.tagName)) return Number(block.tagName.slice(1));
    const like=block.getAttribute('mdlike') || '';
    return /^h[1-6]$/.test(like) ? Number(like.slice(1)) : 0;
  }
  function renderFolds() {
    ensureDocument();
    const stack = [], present = new Set();
    Array.from(write.children).forEach(function (block) {
      const level = levelOf(block), cid = block.getAttribute('cid');
      if (level) { while (stack.length && stack[stack.length - 1].level >= level) stack.pop(); present.add(cid); }
      const hidden = stack.some(function (entry) { return entry.folded; });
      block.toggleAttribute('data-ys-fold-hidden', hidden);
      block.toggleAttribute('data-ys-folded', !!level && folded.has(cid));
      if (level) stack.push({level:level,folded:folded.has(cid)});
    });
    folded.forEach(function (cid) { if (!present.has(cid)) folded.delete(cid); });
    scheduleImage();
  }
  function toggleSection(block) {
    ensureDocument(); if (!block || !levelOf(block)) return notify('请先点击要折叠的章节');
    const cid = block.getAttribute('cid');
    if (folded.has(cid)) folded.delete(cid); else folded.add(cid);
    renderFolds();
  }
  write.addEventListener('mousedown', function (event) {
    if (event.button !== 0 || !api.isEditorView() || sourceMode()) return;
    let block = event.target.closest('h1,h2,h3,h4,h5,h6,p[mdlike^="h"]');
    if (!block || block.parentElement !== write) return;
    const rect = block.getBoundingClientRect();
    if (event.clientX >= rect.left - 29 && event.clientX < rect.left) {
      event.preventDefault(); event.stopImmediatePropagation(); toggleSection(block);
    }
  }, true);
  // No observer inside paragraphs: typing, selecting and inline formatting do not scan a document.
  new MutationObserver(function () {
    ensureDocument();
    api.refreshHeading();
    if (!folded.size) return;
    clearTimeout(foldTimer); foldTimer = setTimeout(renderFolds, 120);
  }).observe(write, {childList:true});

  // A Word-like selection frame lives outside #write, so handles never enter saved content.
  let selectedImage = null, imageFrame, imageBar, widthInput, heightText, imageRaf = 0, dragging = false;
  imageFrame = document.createElement('div'); imageFrame.className = 'ys-image-box'; imageFrame.hidden = true;
  imageBar = document.createElement('div'); imageBar.className = 'ys-image-bar'; imageBar.hidden = true;
  imageBar.appendChild(document.createTextNode('宽'));
  widthInput = document.createElement('input'); widthInput.type = 'number'; widthInput.min = '24'; widthInput.max = '4096'; widthInput.title = '图片宽度（像素，保持比例）';
  imageBar.appendChild(widthInput); imageBar.appendChild(document.createTextNode('px'));
  heightText = document.createElement('span'); heightText.className = 'ys-image-height'; imageBar.appendChild(heightText);
  function hideImage() { selectedImage = null; if (imageFrame) imageFrame.hidden = true; if (imageBar) imageBar.hidden = true; }
  function imageLimit(image) {
    const parent = image.closest('[cid]') || write;
    return Math.min(4096, Math.max(24, parent.clientWidth || write.clientWidth || 920));
  }
  function imageRatio(image) { return image.naturalWidth && image.naturalHeight ? image.naturalHeight / image.naturalWidth : image.getBoundingClientRect().height / image.getBoundingClientRect().width; }
  function placeImage() {
    imageRaf = 0;
    if (dragging) return;
    if (!selectedImage || !selectedImage.isConnected || !api.isEditorView() || sourceMode()) return hideImage();
    const rect = selectedImage.getBoundingClientRect(), top = tools.getBoundingClientRect().bottom;
    if (!rect.width || rect.bottom < top || rect.top > window.innerHeight) { imageFrame.hidden = true; imageBar.hidden = true; return; }
    imageFrame.hidden = false; imageBar.hidden = false;
    Object.assign(imageFrame.style, {left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'});
    imageBar.style.left = Math.max(8,Math.min(rect.left,window.innerWidth-360))+'px';
    imageBar.style.top = Math.max(top+6,rect.top-44)+'px';
    if (document.activeElement !== widthInput) widthInput.value = String(Math.round(rect.width));
    heightText.textContent = '× '+Math.round(rect.height)+' · 等比';
  }
  function scheduleImage() { if (selectedImage && !imageRaf) imageRaf = requestAnimationFrame(placeImage); }
  function selectImage(image) { ensureDocument(); selectedImage = image; placeImage(); }
  function resizeImage(width) {
    if (!selectedImage || !selectedImage.isConnected || !writable()) return;
    const editor = ed(), oldImage = selectedImage, wrapper = oldImage.closest('.md-image,[md-inline="image"],[md-inline="imgtag"]');
    if (!wrapper || !write.contains(wrapper)) return notify('请重新点击图片');
    const parent = wrapper.closest('[cid]'), cid = parent && parent.getAttribute('cid'), fileKey = window.File.filePath;
    const index = parent ? Array.from(parent.querySelectorAll('img')).indexOf(oldImage) : 0;
    const img = document.createElement('img');
    ['alt','title','style','width','height'].forEach(function (name) { if (oldImage.hasAttribute(name)) img.setAttribute(name,oldImage.getAttribute(name)); });
    const src = editor.imgEdit && editor.imgEdit.getSrcFromDom ? editor.imgEdit.getSrcFromDom(wrapper) : wrapper.getAttribute('data-src');
    if (!src) return notify('图片地址尚未加载，请稍后再试');
    img.setAttribute('src',src); img.removeAttribute('width'); img.removeAttribute('height'); img.style.removeProperty('zoom');
    if (width === null) { img.style.removeProperty('width'); img.style.removeProperty('height'); }
    else {
      width = Math.max(24, Math.min(imageLimit(oldImage), Math.round(Number(width))));
      if (!Number.isFinite(width)) return;
      img.style.width = width+'px'; img.style.height = 'auto';
    }
    if (!img.getAttribute('style')) img.removeAttribute('style');
    try {
      editor.writingArea.focus();
      const range = document.createRange(); range.selectNode(wrapper);
      const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
      editor.insertText(img.outerHTML);
      selectedImage = null; imageFrame.hidden = true; imageBar.hidden = true;
      setTimeout(function () {
        if (window.File.filePath !== fileKey) return;
        const block = cid && write.querySelector('[cid="'+cid+'"]');
        const image = block && block.querySelectorAll('img')[Math.max(0,index)];
        if (image) selectImage(image);
      },80);
      notify('已调整图片尺寸 · Ctrl+Z 撤销');
    } catch (error) { hideImage(); notify('图片尚未就绪，请重新点击后调整'); }
  }
  widthInput.addEventListener('change',function () { resizeImage(widthInput.value); });
  widthInput.addEventListener('keydown',function (event) { if (event.key==='Enter') { event.preventDefault(); resizeImage(widthInput.value); } });
  [50,75,100].forEach(function (percent) { imageBar.appendChild(button(percent+'%', '按图片原始宽度的 '+percent+'% 显示',function () { if (selectedImage) resizeImage((selectedImage.naturalWidth || selectedImage.getBoundingClientRect().width)*percent/100); })); });
  imageBar.appendChild(button('恢复','恢复图片原始大小',function () { resizeImage(null); }));
  ['nw','ne','sw','se'].forEach(function (corner) {
    const handle = document.createElement('button'); handle.type='button'; handle.className='ys-image-handle'; handle.dataset.corner=corner; handle.title='拖动等比调整图片大小';
    handle.addEventListener('mousedown',function (event) {
      if (!selectedImage || !writable() || event.button!==0) return;
      event.preventDefault(); event.stopPropagation();
      const image=selectedImage, rect=image.getBoundingClientRect(), ratio=imageRatio(image), startX=event.clientX, direction=corner.indexOf('w')>=0?-1:1;
      let width=rect.width; dragging=true; imageFrame.classList.add('ys-dragging');
      function move(moveEvent) {
        width=Math.max(24,Math.min(imageLimit(image),rect.width+(moveEvent.clientX-startX)*direction));
        Object.assign(imageFrame.style,{width:width+'px',height:width*ratio+'px',left:(direction<0?rect.right-width:rect.left)+'px',top:(corner.indexOf('n')>=0?rect.bottom-width*ratio:rect.top)+'px'});
        widthInput.value=String(Math.round(width)); heightText.textContent='× '+Math.round(width*ratio)+' · 等比';
      }
      function end() {
        document.removeEventListener('mousemove',move,true); document.removeEventListener('mouseup',end,true);
        dragging=false; imageFrame.classList.remove('ys-dragging');
        if (Math.abs(width-rect.width)>1) resizeImage(width); else placeImage();
      }
      document.addEventListener('mousemove',move,true); document.addEventListener('mouseup',end,true);
    });
    imageFrame.appendChild(handle);
  });
  tools.appendChild(imageFrame); tools.appendChild(imageBar);
  document.addEventListener('click',function (event) {
    if (tools.contains(event.target)) return;
    const image=event.target.closest('#write img');
    if (image && !sourceMode()) { selectImage(image); setTimeout(scheduleImage,80); }
    else hideImage();
  });
  document.addEventListener('scroll',scheduleImage,{capture:true,passive:true});
  window.addEventListener('resize',scheduleImage);
  tools.addEventListener('ys-page-widthchange',scheduleImage);

  const commands = [
    {label:'表格',alias:'table biaoge',hint:'3 列',text:'| 列 1 | 列 2 | 列 3 |\n| --- | --- | --- |\n| 内容 | 内容 | 内容 |\n\n'},
    {label:'代码块',alias:'code daima',hint:'代码',text:'```text\n在这里输入代码\n```\n\n'},
    {label:'流程图',alias:'mermaid flow chart liuchengtu tubiao',hint:'Mermaid',text:'```mermaid\ngraph TD\n    A[开始] --> B[处理]\n    B --> C[完成]\n```\n\n'},
    {label:'数学公式',alias:'math formula gongshi',hint:'公式',text:'$$\nE = mc^2\n$$\n\n'},
    {label:'一级标题',alias:'h1 heading1 biaoti1',hint:'H1',text:'# 标题\n\n'},
    {label:'二级标题',alias:'h2 heading2 biaoti2',hint:'H2',text:'## 标题\n\n'},
    {label:'三级标题',alias:'h3 heading3 biaoti3',hint:'H3',text:'### 标题\n\n'},
    {label:'待办列表',alias:'task todo daiban',hint:'☑',text:'- [ ] 待办事项\n'},
    {label:'无序列表',alias:'bullet list wuliebiao',hint:'•',text:'- 列表项\n'},
    {label:'有序列表',alias:'ordered youxuliebiao',hint:'1.',text:'1. 列表项\n'},
    {label:'引用',alias:'quote yinyong',hint:'❞',text:'> 引用内容\n\n'},
    {label:'分割线',alias:'divider hr fengexian',hint:'—',text:'---\n\n'}
  ];
  const slash=document.createElement('div'); slash.className='ys-slash'; slash.hidden=true; slash.setAttribute('role','listbox'); slash.setAttribute('aria-label','斜杠插入命令');
  tools.appendChild(slash);
  let slashContext=null, matches=[], active=0, slashTimer;
  function closeSlash() { clearTimeout(slashTimer); slashTimer=null; if (slash) slash.hidden=true; slashContext=null; }
  function positionSlash() {
    if (!slashContext) return;
    const rect=slashContext.range.getBoundingClientRect(), fallback=slashContext.block.getBoundingClientRect(), top=rect.height?rect.bottom:fallback.bottom;
    slash.style.left=Math.max(8,Math.min(rect.width?rect.left:fallback.left,window.innerWidth-310))+'px';
    const height=slash.getBoundingClientRect().height || Math.min(360,slash.scrollHeight || 360);
    slash.style.top=Math.max(tools.getBoundingClientRect().bottom+5,top+6+height>window.innerHeight?top-height-24:top+6)+'px';
  }
  function runSlash(command) {
    const context=slashContext;
    if (!context || !writable() || !context.block.isConnected || plain(context.block)!==context.text) { closeSlash(); return; }
    closeSlash();
    try {
      ed().writingArea.focus();
      const range=document.createRange(); range.selectNodeContents(context.block);
      const selection=window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
      ed().insertText(command.text);
      notify('已插入'+command.label+' · Ctrl+Z 撤销');
    } catch (error) { notify('请在空白正文段落中输入 /'); }
  }
  function paintSlash() {
    slash.textContent='';
    const title=document.createElement('div'); title.className='ys-slash-title'; title.textContent='插入 · ↑↓ 选择 · Enter 确定 · Esc 关闭'; slash.appendChild(title);
    if (!matches.length) { const empty=document.createElement('div'); empty.className='ys-slash-title'; empty.textContent='没有匹配项'; slash.appendChild(empty); }
    matches.forEach(function (command,index) {
      const b=button(command.label,command.label,function () { runSlash(command); }); b.className=index===active?'ys-active':''; b.setAttribute('role','option'); b.setAttribute('aria-selected',String(index===active));
      const hint=document.createElement('small'); hint.textContent=command.hint; b.appendChild(hint); slash.appendChild(b);
    });
    slash.hidden=false; positionSlash();
    const current=slash.querySelector('.ys-active'); if (current) current.scrollIntoView({block:'nearest'});
  }
  function updateSlash() {
    slashTimer=null; ensureDocument();
    if (!writable()) return closeSlash();
    const selection=window.getSelection();
    if (!selection || !selection.isCollapsed || !selection.rangeCount || !write.contains(selection.anchorNode)) return closeSlash();
    if (selection.anchorNode.nodeType===3 && selection.anchorNode.data.length>80) return closeSlash();
    const block=ed().getMarkElem(selection.anchorNode)[0];
    if (!block || block.tagName!=='P' || api.headingInfo(block).level || block.closest('.md-fences,.CodeMirror,.md-htmlblock') || block.querySelector('code,img,.md-inline-math,.CodeMirror')) return closeSlash();
    const text=plain(block), match=/^\/([a-zA-Z0-9\u3400-\u9fff ]{0,30})$/.exec(text);
    if (!match) return closeSlash();
    const query=match[1].trim().toLowerCase();
    const changed=!slashContext || slashContext.text!==text || slashContext.block!==block;
    slashContext={block:block,text:text,range:selection.getRangeAt(0).cloneRange()};
    matches=commands.filter(function (command) { return (command.label+' '+command.alias).toLowerCase().indexOf(query)>=0; });
    if (changed) active=0; else active=Math.min(active,Math.max(0,matches.length-1));
    paintSlash();
  }
  function scheduleSlash() { clearTimeout(slashTimer); slashTimer=setTimeout(updateSlash,0); }
  write.addEventListener('input',scheduleSlash);
  write.addEventListener('compositionend',scheduleSlash);
  write.addEventListener('keyup',function (event) { if (!event.isComposing && !/^(Arrow|Enter|Tab|Escape)/.test(event.key)) scheduleSlash(); });
  document.addEventListener('mousedown',function (event) { if (!slash.contains(event.target) && !write.contains(event.target)) closeSlash(); },true);
  window.addEventListener('keydown',function (event) {
    if (!api.isEditorView()) return;
    if (event.key==='Escape') { closeSlash(); hideImage(); return; }
    if (slash.hidden || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key==='ArrowDown' || event.key==='ArrowUp') {
      event.preventDefault(); event.stopImmediatePropagation();
      if (matches.length) active=(active+(event.key==='ArrowDown'?1:-1)+matches.length)%matches.length;
      paintSlash();
    } else if ((event.key==='Enter' || event.key==='Tab') && matches.length) {
      event.preventDefault(); event.stopImmediatePropagation(); runSlash(matches[active]);
    }
  },true);
  document.addEventListener('selectionchange',function () {
    ensureDocument();
    if (!slash.hidden) {
      const selection=window.getSelection();
      if (!selection || !selection.rangeCount || !slashContext || !slashContext.block.contains(selection.anchorNode)) closeSlash();
    }
  });
  tools.addEventListener('ys-editor-viewchange',function () {
    if (!api.isEditorView()) { closeSlash(); hideImage(); }
    measureBar();
  });
  ensureDocument(); measureBar();
}());
