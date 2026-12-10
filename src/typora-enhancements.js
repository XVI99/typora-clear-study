/* Local Typora enhancements. No network, clipboard access, or external dependencies. */
(function () {
  'use strict';
  if (window.YsTyporaEnhancements) return;
  const scriptUrl = document.currentScript && document.currentScript.src;
  const KEY = 'ys.typora.editor-font-size.v1';
  const PAGE_WIDTH_KEY = 'ys.typora.page-width.v1';
  const MAX_STYLE_SELECTION = 32768;
  const COLORS = [
    ['红', '#c43d4b'], ['橙', '#a45d18'], ['绿', '#257549'],
    ['青', '#0f766e'], ['蓝', '#285fa8'], ['紫', '#7851a9']
  ];
  const HIGHLIGHTS = [
    ['黄', '#fff0b7'], ['橙', '#ffe0bf'], ['绿', '#d8f1d8'],
    ['青', '#d2efeb'], ['蓝', '#dbeafe'], ['紫', '#eadffd']
  ];
  let size = 18;
  try { size = Math.max(12, Math.min(48, Number(localStorage.getItem(KEY)) || 18)); } catch (_) {}
  let root, popup, sizeLabel, status, saved, heading, swatches, picker, cursor, headingSelect, applying = false, toastTimer;
  let pageWidth = 'auto', pageSelect, pageCustomOption, pagePopup, pageInput, pageError;
  try { pageWidth = parsePageWidth(localStorage.getItem(PAGE_WIDTH_KEY)) || 'auto'; } catch (_) {}
  let paletteMode = 'foreground';
  let formatSample = null;
  const COLOR_KEY = 'ys.typora.colors.v1';
  const lastColors = { foreground: '#c43d4b', background: '#fff0b7' };
  const indicators = {}, colorArrows = {};
  try {
    const stored = JSON.parse(localStorage.getItem(COLOR_KEY) || '{}');
    Object.keys(lastColors).forEach(function (mode) { if (/^#[0-9a-f]{6}$/i.test(stored[mode])) lastColors[mode] = stored[mode]; });
  } catch (_) {}
  let headingMenuOpen = false, headingContext = null;
  const api = { version: '1.7.0', get fontSize() { return size; }, get pageWidth() { return pageWidth; }, setPageWidth: setPageWidth, updateTextNodes: updateTextNodes, isEditorView: isEditorView, headingInfo: headingInfo, notify: message, refreshHeading: function () { capture(); } };
  window.YsTyporaEnhancements = api;

  function editor() { return window.File && window.File.editor; }
  function isEditorView() {
    return !document.body.classList.contains('megamenu-opened') && !document.body.classList.contains('show-preference-panel');
  }
  function message(text) {
    status.textContent = text;
    status.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { status.hidden = true; }, 2500);
  }
  function setSize(next) {
    size = Math.max(12, Math.min(48, Math.round(next)));
    document.documentElement.style.setProperty('--ys-editor-font-size', size + 'px');
    sizeLabel.value = String(size);
    if (!Array.from(sizeLabel.options).some(function (option) { return option.value === String(size); })) {
      const option = document.createElement('option'); option.value = String(size); option.textContent = size + 'px'; sizeLabel.appendChild(option);
      sizeLabel.value = String(size);
    }
    try { localStorage.setItem(KEY, String(size)); } catch (_) {}
    const ed = editor();
    if (ed && ed.sourceView && ed.sourceView.cm) ed.sourceView.cm.refresh();
  }
  function isInWrite(node) {
    const write = document.getElementById('write');
    return !!write && !!node && (write === node || write.contains(node));
  }
  function parsePageWidth(value) {
    value = String(value || '').toLowerCase().replace(/\s/g, '');
    if (value === 'auto') return value;
    const match = /^(\d+)(px|%)$/.exec(value);
    if (!match) return null;
    const width = Number(match[1]), percent = match[2] === '%';
    if (!Number.isFinite(width) || width < (percent ? 30 : 320) || width > (percent ? 100 : 7680)) return null;
    return width + match[2];
  }
  function updatePageSelect() {
    const preset = ['auto', '920px', '1200px'].indexOf(pageWidth) >= 0;
    pageCustomOption.hidden = preset;
    pageCustomOption.value = preset ? 'current' : pageWidth;
    pageCustomOption.textContent = '页宽 · ' + pageWidth;
    pageSelect.value = pageWidth;
  }
  function setPageWidth(next) {
    const value = parsePageWidth(next);
    if (!value) return false;
    pageWidth = value;
    document.documentElement.style.setProperty('--ys-page-width', value === 'auto' ? 'none' : value);
    updatePageSelect();
    try { localStorage.setItem(PAGE_WIDTH_KEY, value); } catch (_) {}
    const ed = editor();
    if (ed && ed.sourceView && ed.sourceView.cm) ed.sourceView.cm.refresh();
    // View-only changes: refresh floating controls without touching Markdown or undo.
    root.dispatchEvent(new Event('ys-page-widthchange'));
    return true;
  }
  function openPageWidth() {
    popup.hidden = true; status.hidden = true;
    updatePageSelect();
    pageInput.value = pageWidth === 'auto' ? '90%' : pageWidth;
    pageError.hidden = true; pagePopup.hidden = false;
    positionPagePopup();
    pageInput.focus(); pageInput.select();
  }
  function positionPagePopup() {
    const rect = pageSelect.getBoundingClientRect();
    pagePopup.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - 286)) + 'px';
    pagePopup.style.top = ((root.getBoundingClientRect().height || 49) + 8) + 'px';
  }
  function applyPageWidth() {
    if (!setPageWidth(pageInput.value)) {
      pageError.hidden = false; pageInput.focus(); return;
    }
    pagePopup.hidden = true; pageSelect.focus();
  }
  function headingInfo(element) {
    if (!element) return { value: 'paragraph', level: 0, block: null, node: null };
    if (element.nodeType !== 1) element = element.parentElement;
    if (element.id === 'write' && element.childNodes.length) {
      const selection = window.getSelection();
      element = element.childNodes[Math.min(selection ? selection.anchorOffset : 0, element.childNodes.length - 1)];
      if (element.nodeType !== 1) element = element.parentElement;
    }
    let block = element.closest('h1,h2,h3,h4,h5,h6,[mdlike],p,[cid]');
    if (!block) return { value: 'paragraph', level: 0, block: null, node: null };
    let level = /^H[1-6]$/.test(block.tagName) ? Number(block.tagName.slice(1)) : 0;
    const like = block.getAttribute('mdlike') || '';
    if (/^h[1-6]$/.test(like)) level = Number(like.slice(1));
    let node = null;
    try {
      const ed = editor(); node = ed.findNodeByElem(window.$(block));
      const depth = Number(node && node.get && node.get('depth'));
      if (depth >= 1 && depth <= 6 && (node.get('type') === 'heading' || /^h[1-6]$/.test(like))) level = depth;
    } catch (_) {}
    return { value: level ? 'header' + level : 'paragraph', level: level, block: block, node: node };
  }
  function applyHeading(value) {
    const ed = editor(), context = headingContext;
    headingMenuOpen = false;
    if (!ed || !context || window.File.isLocked || ed.sourceView.inSourceMode) return;
    applying = true;
    try {
      ed.writingArea.focus();
      if (context.cursor) ed.undo.exeCommand(context.cursor);
      const info = headingInfo(context.block);
      // Selecting the current level is a no-op, never a toggle back to body text.
      if (info.value !== value) ed.stylize.changeBlock(value, info.node || undefined, false);
      headingSelect.value = value;
    } catch (error) { message('请先点击要设置的标题或段落'); }
    finally { applying = false; headingContext = null; setTimeout(function () { capture(); }, 0); }
  }
  function capture(materialize) {
    if (!isEditorView()) return saved = null;
    if (applying) return saved;
    const needsText = materialize === true;
    const needsCursor = needsText || materialize === 'cursor';
    const ed = editor();
    if (!ed) return null;
    if (ed.sourceView && ed.sourceView.inSourceMode) {
      const cm = ed.sourceView.cm;
      if (cm && cm.hasFocus()) {
        const from = cm.getCursor('from'), to = cm.getCursor('to');
        saved = from.line !== to.line || from.ch !== to.ch ? { cm: cm, from: from, to: to, lazy: true } : null;
        if (saved && needsText) {
          const text = cm.getRange(from, to);
          saved = text && text.length <= MAX_STYLE_SELECTION && !/\r|\n/.test(text) ? { cm: cm, text: text, from: from, to: to } : null;
        }
      }
      return saved;
    }
    const selection = window.getSelection();
    if (!selection || !selection.rangeCount || !isInWrite(selection.anchorNode)) return saved;
    if (needsCursor) { try { cursor = ed.selection.buildUndo(); } catch (_) {} }
    const element = selection.anchorNode.nodeType === 1 ? selection.anchorNode : selection.anchorNode.parentElement;
    const headingValue = headingInfo(element).value;
    if (headingSelect && !headingMenuOpen && headingSelect.value !== headingValue) headingSelect.value = headingValue;
    saved = null;
    if (selection.isCollapsed || !isInWrite(selection.focusNode)) return null;
    try {
      const range = selection.getRangeAt(0);
      if (!needsText) return saved = { range: range.cloneRange(), lazy: true };
      if (range.toString().length > MAX_STYLE_SELECTION) return null;
      const start = ed.getMarkElem(range.startContainer)[0];
      const end = ed.getMarkElem(range.endContainer)[0];
      if (!start || start !== end || !/^(P|H[1-6]|LI|TD|TH)$/.test(start.tagName)) return null;
      if (start.closest('.md-fences,.md-math-block,.md-htmlblock') || start.querySelector('.CodeMirror')) return null;
      const r = ed.selection.getRangy();
      const fragment = ed.UserOp.prepMarkHtml(r.toHtml(), ed);
      const markdown = ed.UserOp.getMarkdownSourceFrom(fragment.html()).replace(/\n+$/, '');
      if (!markdown || /\r|\n/.test(markdown)) return null;
      saved = { range: range.cloneRange(), block: start, blockText: start.textContent, text: markdown };
    } catch (error) { console.warn('[Clear Study] selection unavailable', error); }
    return saved;
  }
  function cleanSelectedStyle(text, property) {
    // Keep every span boundary and unrelated style so text and background can coexist.
    return text.replace(/<span\b[^>]*>/gi, function (tag) {
      return tag.replace(/\sstyle=(["'])([\s\S]*?)\1/i, function (_, quote, styles) {
        const remaining = styles.split(';').filter(function (declaration) {
          const key = declaration.split(':', 1)[0].trim().toLowerCase();
          return key !== property && !(property === 'background-color' && key === 'background');
        }).filter(function (declaration) { return declaration.trim(); }).join(';');
        return remaining ? ' style=' + quote + remaining + quote : '';
      });
    });
  }
  function textWithoutMeta(node) {
    const clone = node.cloneNode(true);
    clone.querySelectorAll('.md-meta,.md-content,.md-blockmeta,.md-header-meta,.md-rawblock-tooltip').forEach(function (item) { item.remove(); });
    return clone.textContent.replace(/\u200b/g, '');
  }
  function textRange(rootNode, start, end) {
    const walker = document.createTreeWalker(rootNode, 4);
    const result = document.createRange();
    let position = 0, node, began = false;
    while ((node = walker.nextNode())) {
      const next = position + node.data.length;
      if (!began && start <= next) { result.setStart(node, Math.max(0, start - position)); began = true; }
      if (began && end <= next) { result.setEnd(node, Math.max(0, end - position)); return result; }
      position = next;
    }
    throw new Error('selection offset outside paragraph');
  }
  function selectionContext(wholeParagraph) {
    const ed = editor(), current = window.getSelection();
    let range = current && current.rangeCount && isInWrite(current.anchorNode) ? current.getRangeAt(0).cloneRange() : saved && saved.range;
    if (!ed || ed.sourceView.inSourceMode || !range) throw new Error('请先选择正文中的文字');
    if (window.File.isLocked || ed.writingArea.getAttribute('contenteditable') === 'false') throw new Error('当前文档不可编辑');
    const block = ed.getMarkElem(range.startContainer)[0], endBlock = ed.getMarkElem(range.endContainer)[0];
    if (!block || block !== endBlock || !/^(P|H[1-6]|LI|TD|TH)$/.test(block.tagName) || !block.isConnected) throw new Error('请在同一段落内操作');
    if (block.querySelector('.CodeMirror,.md-math-inline,.md-inline-math,.MathJax,svg,img,video,iframe')) throw new Error('此处含公式、图片或代码，请先单独选择普通文字段落');
    if (block.textContent.length > MAX_STYLE_SELECTION) throw new Error('这段内容较长，请拆成较短段落后操作');
    if (wholeParagraph) range.selectNodeContents(block);
    if (range.collapsed) throw new Error('请先选中文字');
    const before = document.createRange(); before.selectNodeContents(block); before.setEnd(range.startContainer, range.startOffset);
    const plainBefore = textWithoutMeta(before.cloneContents());
    const selectedText = textWithoutMeta(range.cloneContents());
    if (!selectedText) throw new Error('选区中没有可处理的文字');
    const node = ed.findNodeByElem(window.$(block));
    ed.store(block.getAttribute('cid'));
    const html = ed.export.exportCollection([node], {}, { forPrint: false, noStyle: true, exportFooter: false, prettyForRendering: true, split: '\n', anchorList: [] });
    const container = document.createElement('div'); container.innerHTML = html;
    const semantic = container.querySelector('p,h1,h2,h3,h4,h5,h6,li,td,th') || container;
    const layout = {};
    let layoutSpan = semantic.firstElementChild;
    while (semantic.children.length === 1 && layoutSpan && layoutSpan.tagName === 'SPAN' && (layoutSpan.style.display === 'block' || (layoutSpan.style.display === 'inline-block' && layoutSpan.style.width === '100%'))) {
      ['text-align','line-height','text-indent','margin-left'].forEach(function (key) { if (layoutSpan.style.getPropertyValue(key)) layout[key] = layoutSpan.style.getPropertyValue(key); layoutSpan.style.removeProperty(key); });
      layoutSpan.style.removeProperty('display');
      layoutSpan.style.removeProperty('width');
      if (!layoutSpan.getAttribute('style')) { unwrap(layoutSpan); layoutSpan = semantic.firstElementChild; } else break;
    }
    const walker = document.createTreeWalker(semantic, 4); let leaf;
    while ((leaf = walker.nextNode())) leaf.data = leaf.data.replace(/\u200b/g, '');
    const fullText = semantic.textContent, liveText = textWithoutMeta(block);
    let start = plainBefore.length;
    if (fullText !== liveText || fullText.slice(start, start + selectedText.length) !== selectedText) {
      start = fullText.indexOf(selectedText);
      if (start < 0 || fullText.indexOf(selectedText, start + 1) >= 0) throw new Error('这段内容含复杂格式，请缩小选区后再试');
    }
    const scroll = document.querySelector('content') || document.scrollingElement;
    return { ed: ed, block: block, semantic: semantic, range: textRange(semantic, start, start + selectedText.length), text: selectedText, layout: layout, scroll:scroll, scrollTop:scroll && scroll.scrollTop,
      caretEnd: plainBefore.length + selectedText.length, visibleText: liveText, parent: block.parentElement,
      cid: block.getAttribute('cid'), before: block.previousElementSibling, after: block.nextElementSibling };
  }
  function splitSemantic(context) {
    const range = context.range, rootNode = context.semantic;
    const before = document.createRange(); before.selectNodeContents(rootNode); before.setEnd(range.startContainer, range.startOffset);
    const after = document.createRange(); after.selectNodeContents(rootNode); after.setStart(range.endContainer, range.endOffset);
    const middle = document.createElement('div'); let fragment = range.cloneContents();
    let parent = range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
    while (parent && parent !== rootNode) { const shell = parent.cloneNode(false); shell.appendChild(fragment); fragment = shell; parent = parent.parentElement; }
    middle.appendChild(fragment);
    return { before: before.cloneContents(), middle: middle, after: after.cloneContents() };
  }
  function unwrap(element) { element.replaceWith.apply(element, Array.from(element.childNodes)); }
  function normalizeInline(rootNode) {
    // Range cloning can leave empty wrappers at exact style boundaries.
    // Typora shows empty HTML tags as literal text, so remove those shells.
    Array.from(rootNode.querySelectorAll('span,strong,em,u,s,del,b,i,code,font,mark')).reverse().forEach(function (element) {
      if (!element.textContent && !element.querySelector('br,img,svg,video,audio,math,iframe,a[name],a[id]')) element.remove();
    });
    Array.from(rootNode.querySelectorAll('span')).reverse().forEach(function (span) {
      if (!span.getAttribute('style') && span.attributes.length <= 1) unwrap(span);
    });
    [rootNode].concat(Array.from(rootNode.querySelectorAll('*'))).forEach(function (parent) {
      let child = parent.firstChild;
      while (child && child.nextSibling) {
        const next = child.nextSibling;
        if (child.nodeType === 1 && next.nodeType === 1 && child.tagName === next.tagName && /^(SPAN|STRONG|EM|U|S|DEL|B|I)$/.test(child.tagName) && child.cloneNode(false).outerHTML === next.cloneNode(false).outerHTML) {
          while (next.firstChild) child.appendChild(next.firstChild); next.remove();
        } else child = next;
      }
    });
  }
  function markdownSafeHtml(node) {
    if (node.nodeType === 3) {
      const holder = document.createElement('div'); holder.textContent = node.data;
      // Entities preserve literal Markdown symbols in text and inline HTML/code.
      return holder.innerHTML.replace(/([\\`*_{}\[\]()#+.!|~^=$-])/g, function (symbol) { return '&#' + symbol.charCodeAt(0) + ';'; });
    }
    if (node.nodeType === 1) {
      const shell = node.cloneNode(false).outerHTML, closing = shell.lastIndexOf('</');
      return closing < 0 ? shell : shell.slice(0, closing) + Array.from(node.childNodes).map(markdownSafeHtml).join('') + shell.slice(closing);
    }
    const holder = document.createElement('div'); holder.appendChild(node.cloneNode(true)); return holder.innerHTML;
  }
  function restoreStyledCaret(context) {
    const ed = context.ed, candidates = [context.target, context.block];
    if (context.cid && ed.findElemById) candidates.push(ed.findElemById(context.cid)[0]);
    if (context.before && context.before.isConnected) candidates.push(context.before.nextElementSibling);
    if (context.after && context.after.isConnected) candidates.push(context.after.previousElementSibling);
    if (!context.before && context.parent && context.parent.isConnected) candidates.push(context.parent.firstElementChild);
    const target = candidates.find(function (element) { return element && element.isConnected && textWithoutMeta(element) === context.visibleText; });
    if (!target) return;
    const walker = document.createTreeWalker(target, 4, {acceptNode:function (node) {
      return node.parentElement.closest('.md-meta,.md-content,.md-blockmeta,.md-header-meta,.md-rawblock-tooltip') ? 2 : 1;
    }});
    let remaining = context.caretEnd, node, anchor = null, offset = 0;
    while ((node = walker.nextNode())) {
      const length = node.data.replace(/\u200b/g, '').length;
      if (remaining <= length) {
        anchor = node; offset = 0;
        while (offset < node.data.length && remaining > 0) { if (node.data[offset] !== '\u200b') remaining--; offset++; }
        break;
      }
      remaining -= length;
    }
    if (!anchor) return;
    ed.writingArea.focus();
    const range = document.createRange(); range.setStart(anchor, offset); range.collapse(true);
    const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
    if (api.caret && api.caret.setHint) api.caret.setHint(target, context.caretEnd);
    const mark = ed.getMarkElem(anchor)[0];
    if (mark) ed.focusCid = mark.getAttribute('cid');
    // Keep redo and the next toolbar action at the corrected insertion point too.
    if (ed.selection && ed.selection.buildUndo) {
      const cursor = ed.selection.buildUndo(); ed.lastCursor = cursor;
      const command = ed.undo && ed.undo.lastRegisteredOperationCommand && ed.undo.lastRegisteredOperationCommand();
      if (command && command.redo) command.redo.push(cursor);
    }
  }
  function updateTextNodes(changes, options) {
    const ed = editor();
    if (!isEditorView() || !ed || window.File.isLocked || ed.sourceView.inSourceMode) throw new Error('请切回可编辑的正文');
    ed.undo.endSnap(true); ed.store();
    const scroll = document.querySelector('content') || document.scrollingElement, scrollTop = scroll && scroll.scrollTop;
    const originalSelection = window.getSelection(), originalRange = originalSelection && originalSelection.rangeCount ? originalSelection.getRangeAt(0).cloneRange() : null;
    const stages = changes.map(function (change) {
      const element = change.element, id = element.getAttribute('cid');
      if (!id || !element.isConnected) throw new Error('内容已经变化，请重新操作');
      const node = ed.store(id) || ed.findNodeByElem(window.$(element));
      if (!node || node.get('children') && node.get('children').length) throw new Error('此处包含复杂结构，请在普通单元格或列表段落操作');
      const oldText = node.get('text') || '', nextText = change.transform(oldText);
      return {node:node,id:id,oldText:oldText,nextText:nextText,oldHtml:element.innerHTML};
    }).filter(function (stage) { return stage.oldText !== stage.nextText; });
    if (!stages.length) return false;
    const command = ed.undo.UndoManager.makeEmptyCommand(ed.selection.buildUndo()), applied = [];
    const previous = options && options.appendToPrevious && ed.undo.lastRegisteredOperationCommand();
    try {
      stages.forEach(function (stage) {
        command.undo.push({type:'text',id:stage.id,text:stage.oldText,html:stage.oldHtml});
        stage.node.set('text',stage.nextText); applied.push(stage);
        ed.findElemById(stage.id).replaceWith(stage.node.toHTML());
        command.redo.push({type:'text',id:stage.id,text:stage.nextText,html:ed.findElemById(stage.id)[0].innerHTML});
      });
      ed.writingArea.focus();
      const target = ed.findElemById(stages[0].id);
      if (originalRange && originalRange.startContainer.isConnected && isInWrite(originalRange.startContainer)) {
        originalSelection.removeAllRanges(); originalSelection.addRange(originalRange);
        const mark=ed.getMarkElem(originalRange.startContainer)[0];if(mark)ed.focusCid=mark.getAttribute('cid');
      } else {if (ed.selection.jumpIntoElemEnd) ed.selection.jumpIntoElemEnd(target);ed.focusCid=stages[0].id;}
      command.redo.push(ed.selection.buildUndo());
      if (previous) { ed.undo.UndoManager.append(previous,command); if(ed.syncChange)ed.syncChange(command.redo); }
      else ed.undo.register(command);
      ed.quickRefresh();
      if (scroll) scroll.scrollTop=scrollTop;
      saved = null;
      return true;
    } catch (error) {
      applied.forEach(function (stage) { stage.node.set('text',stage.oldText); ed.findElemById(stage.id).replaceWith(stage.node.toHTML()); });
      throw error;
    }
  }
  function writeSemantic(context, rootNode) {
    normalizeInline(rootNode);
    if (Object.keys(context.layout).length) {
      const layout = document.createElement('span'); layout.setAttribute('style', 'display:inline-block;width:100%;' + Object.keys(context.layout).map(function (key) { return key + ':' + context.layout[key]; }).join(';'));
      while (rootNode.firstChild) layout.appendChild(rootNode.firstChild); rootNode.appendChild(layout);
    }
    const fullRange = document.createRange(); fullRange.selectNodeContents(context.block);
    context.ed.writingArea.focus();
    const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(fullRange);
    // Insert as Markdown source so Typora keeps explicit inline HTML styles.
    // Its HTML clipboard importer intentionally strips most CSS properties.
    const expandedHeading = context.block.tagName === 'P' && /^h([1-6])$/.exec(context.block.getAttribute('mdlike') || '');
    const prefix = expandedHeading ? '#'.repeat(Number(expandedHeading[1])) + ' ' : '';
    context.ed.insertText(prefix + Array.from(rootNode.childNodes).map(markdownSafeHtml).join(''));
    if (expandedHeading && context.ed.simpleParse && context.ed.undo.UndoManager && context.ed.undo.UndoManager.append) {
      const ed = context.ed, command = ed.undo.lastRegisteredOperationCommand();
      const block = ed.getMarkElem(window.getSelection().anchorNode)[0];
      if (block && block.tagName === 'P') {
        ed.store(block.getAttribute('cid'));
        const parsed = ed.simpleParse(ed.findNodeByElem(window.$(block)));
        if (parsed) {
          ed.findElemById(parsed[2]).replaceWith(parsed[1]);
          const target = ed.findElemById(parsed[3][0].cid);
          context.target = target[0];
          target.addClass('md-focus'); ed.focusCid = parsed[3][0].cid;
          const end = document.createRange(); end.selectNodeContents(target[0]); end.collapse(false);
          selection.removeAllRanges(); selection.addRange(end);
          parsed[0].redo.push(ed.selection.buildUndo());
          if (command) ed.undo.UndoManager.append(command, parsed[0]); else ed.undo.register(parsed[0]);
          ed.quickRefresh();
          if (ed.brush && ed.brush.focusContainer) ed.brush.focusContainer(target);
        }
      }
    }
    restoreStyledCaret(context);
    if (context.scroll) context.scroll.scrollTop=context.scrollTop;
    saved = null;
  }
  function rewriteInline(properties, clearMode, label) {
    applying = true;
    try {
      const context = selectionContext(false), pieces = splitSemantic(context), middle = pieces.middle;
      if (clearMode === 'all') middle.textContent = context.text;
      else {
        const remove = Object.keys(properties || {});
        if (clearMode === 'foreground') remove.push('color');
        if (clearMode === 'background') remove.push('background-color', 'background');
        if (remove.indexOf('color') >= 0) middle.querySelectorAll('font[color]').forEach(function (font) { font.removeAttribute('color'); });
        if (remove.indexOf('background-color') >= 0) Array.from(middle.querySelectorAll('mark')).reverse().forEach(unwrap);
        if (clearMode === 'paint') {
          ['strong','b','em','i','u','s','del'].forEach(function (tag) { Array.from(middle.querySelectorAll(tag)).reverse().forEach(unwrap); });
        }
        middle.querySelectorAll('[style]').forEach(function (element) {
          remove.forEach(function (key) { element.style.removeProperty(key); });
          if (!element.getAttribute('style')) element.removeAttribute('style');
        });
        if (properties && Object.keys(properties).length) {
          const wrap = document.createElement('span');
          wrap.setAttribute('style', Object.keys(properties).map(function (key) { return key + ':' + properties[key]; }).join(';'));
          while (middle.firstChild) wrap.appendChild(middle.firstChild); middle.appendChild(wrap);
        }
      }
      const output = document.createElement('div'); output.appendChild(pieces.before);
      while (middle.firstChild) output.appendChild(middle.firstChild); output.appendChild(pieces.after);
      writeSemantic(context, output); popup.hidden = true; message(label + ' · Ctrl+Z 撤销'); return true;
    } catch (error) { message(error.message || '请重新选择文字'); return false; }
    finally { applying = false; }
  }
  function takeFormat() {
    const ed = editor(), selection = window.getSelection();
    if (!ed || !selection || !isInWrite(selection.anchorNode)) return message('请先点击作为样本的文字');
    let element = selection.anchorNode.nodeType === 1 ? selection.anchorNode : selection.anchorNode.parentElement;
    const computed = getComputedStyle(element), decorations = [];
    let background = 'transparent', parent = element;
    while (parent && parent !== ed.writingArea) {
      const style = getComputedStyle(parent);
      if (background === 'transparent' && style.backgroundColor !== 'rgba(0, 0, 0, 0)' && style.backgroundColor !== 'transparent') background = style.backgroundColor;
      if (/underline/.test(style.textDecorationLine) && decorations.indexOf('underline') < 0) decorations.push('underline');
      if (/line-through/.test(style.textDecorationLine) && decorations.indexOf('line-through') < 0) decorations.push('line-through');
      parent = parent.parentElement;
    }
    formatSample = { color: computed.color, 'background-color': background, 'font-size': computed.fontSize, 'font-weight': computed.fontWeight, 'font-style': computed.fontStyle, 'text-decoration': decorations.join(' ') || 'none' };
    message('已取样：选择目标文字，再点格式刷');
  }
  function paintFormat() {
    if (!formatSample) return message('请先在样本文字上点击「取样」');
    rewriteInline(formatSample, 'paint', '已应用样本格式');
  }
  function paragraphStyle(properties) {
    applying = true;
    try {
      const context = selectionContext(true), rootNode = document.createElement('div'); rootNode.innerHTML = context.semantic.innerHTML;
      Object.assign(context.layout, properties);
      writeSemantic(context, rootNode); message('已设置当前段落 · Ctrl+Z 撤销');
    } catch (error) { message(error.message || '请先点击正文段落'); }
    finally { applying = false; }
  }
  function renderPalette() {
    const background = paletteMode === 'background';
    heading.textContent = background ? '给选中的文字加背景色' : '给选中的文字上色';
    picker.value = lastColors[paletteMode];
    picker.title = background ? '选择其他背景颜色' : '选择其他文字颜色';
    swatches.textContent = '';
    (background ? HIGHLIGHTS : COLORS).forEach(function (entry) {
      const b = button('', entry[0] + (background ? '色背景' : '色文字'), function () { applyColor(entry[1]); });
      b.className = 'ys-swatch';
      const dot = document.createElement('span'); dot.className = 'ys-dot'; dot.style.background = entry[1]; b.appendChild(dot);
      const label = document.createElement('span'); label.textContent = entry[0]; b.appendChild(label); swatches.appendChild(b);
    });
  }
  function togglePalette(mode) {
    pagePopup.hidden = true;
    capture(true);
    const close = !popup.hidden && paletteMode === mode;
    paletteMode = mode;
    renderPalette();
    popup.hidden = close;
    const rect = colorArrows[mode].getBoundingClientRect();
    popup.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - 286)) + 'px';
    popup.style.top = ((root.getBoundingClientRect().height || 49) + 8) + 'px';
    status.hidden = true;
  }
  function updateIndicators() {
    Object.keys(indicators).forEach(function (mode) { indicators[mode].style.background = lastColors[mode]; });
    try { localStorage.setItem(COLOR_KEY, JSON.stringify(lastColors)); } catch (_) {}
  }
  function applyCurrent(mode) {
    pagePopup.hidden = true;
    capture(true);
    paletteMode = mode;
    popup.hidden = true;
    applyColor(lastColors[mode]);
  }
  function applyColor(color) {
    const ed = editor();
    const selection = saved;
    if (!ed || !selection || selection.lazy) return message('请选中同一段内的文字；较长内容请分段处理');
    if (!/^#[0-9a-f]{6}$/i.test(color)) return;
    if (window.File.isLocked || ed.writingArea.getAttribute('contenteditable') === 'false') return message('当前文档不可编辑');
    const background = paletteMode === 'background';
    const property = background ? 'background-color' : 'color';
    if (!selection.cm && ed.export && ed.export.exportCollection) {
      if (rewriteInline({ [property]: color }, null, background ? '已设置背景颜色' : '已设置文字颜色')) {
        lastColors[paletteMode] = color; updateIndicators();
      }
      return;
    }
    const text = cleanSelectedStyle(selection.text, property);
    const wrapped = '<span style="' + property + ':' + color + '">' + text + '</span>';
    applying = true;
    try {
      if (selection.cm) {
        if (!ed.sourceView.inSourceMode || selection.cm.getRange(selection.from, selection.to) !== selection.text) throw new Error('stale selection');
        selection.cm.setSelection(selection.from, selection.to);
        selection.cm.replaceSelection(wrapped, 'end', '+clear-study-color');
        selection.cm.focus();
      } else {
        if (ed.sourceView.inSourceMode || !selection.block.isConnected || selection.block.textContent !== selection.blockText) throw new Error('stale selection');
        ed.writingArea.focus();
        const nativeSelection = window.getSelection();
        nativeSelection.removeAllRanges();
        nativeSelection.addRange(selection.range);
        // The native paste pipeline updates Typora's document model and undo stack.
        ed.insertText(wrapped);
      }
      popup.hidden = true;
      saved = null;
      lastColors[paletteMode] = color;
      updateIndicators();
      message((background ? '已设置背景颜色' : '已设置文字颜色') + ' · Ctrl+Z 撤销');
    } catch (error) {
      saved = null;
      message('请重新选中文字后再试');
      console.warn('[Clear Study] color not applied', error);
    } finally { applying = false; }
  }
  function button(label, title, handler) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.title = title;
    b.addEventListener('mousedown', function (event) { event.preventDefault(); });
    b.addEventListener('click', handler);
    return b;
  }
  function nativeFormat(action) {
    const ed = editor();
    if (!ed || window.File.isLocked) return;
    if (ed.sourceView.inSourceMode) return message('请切回正文编辑后使用格式栏');
    try {
      capture('cursor');
      ed.writingArea.focus();
      if (cursor) ed.undo.exeCommand(cursor);
      action(ed.stylize);
      saved = null;
    } catch (error) { message('请先点击正文，再使用格式按钮'); console.warn('[Clear Study] format unavailable', error); }
  }
  function separator(bar) {
    const line = document.createElement('span'); line.className = 'ys-separator'; bar.appendChild(line);
  }
  function colorControl(bar, mode, label, title) {
    const group = document.createElement('div'); group.className = 'ys-color-group';
    const main = button(label, title, function () { applyCurrent(mode); }); main.className = 'ys-color-main';
    const indicator = document.createElement('span'); indicator.className = 'ys-color-indicator'; main.appendChild(indicator); indicators[mode] = indicator;
    const arrow = button('⌄', mode === 'foreground' ? '选择文字颜色' : '选择背景颜色', function () { togglePalette(mode); }); arrow.className = 'ys-color-arrow'; colorArrows[mode] = arrow;
    group.appendChild(main); group.appendChild(arrow); bar.appendChild(group);
  }
  function mount() {
    if (!editor() || !editor().selection || !editor().UserOp) return false;
    const style = document.createElement('style');
    style.id = 'clear-study-enhancement-style';
    style.textContent = `
      @media screen {
        #write { font-size: var(--ys-editor-font-size, 18px) !important; box-sizing:border-box; width:calc(100% - var(--ys-page-gutter,24px) - var(--ys-page-gutter,24px)) !important; max-width:var(--ys-page-width,none) !important; margin-left:auto !important; margin-right:auto !important; }
        #write .md-html-inline > .md-meta { display: none !important; }
        body.ys-toolbar-ready:not(.megamenu-opened):not(.show-preference-panel) #write { margin-top: 86px !important; }
        body.ys-toolbar-ready:not(.megamenu-opened):not(.show-preference-panel) #typora-sidebar { top: 82px !important; }
        #typora-source .CodeMirror, .typora-sourceview .CodeMirror { font-size: var(--ys-editor-font-size, 18px) !important; }
      }
      #ys-typora-tools, #ys-typora-tools * { box-sizing: border-box; }
      #ys-typora-tools { position: fixed; z-index: 1001; left: 0; right: 0; top: var(--ys-tools-top,0px); color: #343a42; background: #fff; border-bottom: 1px solid #e6e8ed; font: 13px/1.4 'Segoe UI','Microsoft YaHei',sans-serif; }
      body.megamenu-opened #ys-typora-tools,body.show-preference-panel #ys-typora-tools { display:none !important; }
      #ys-typora-tools [hidden] { display: none !important; }
      #ys-typora-tools .ys-bar { display: flex; align-items: center; gap: 3px; height: 49px; max-width: 1760px; margin: auto; padding: 5px 14px; overflow-x: auto; }
      #ys-typora-tools .ys-bar > * { flex-shrink: 0; }
      #ys-typora-tools button { border: 0; border-radius: 5px; margin: 0; padding: 6px 8px; color: #343a42; background: transparent; font: inherit; cursor: pointer; line-height: 22px; min-width: 32px; height: 34px; }
      #ys-typora-tools button:hover, #ys-typora-tools button:focus-visible { background: #eaf1fc; color: #285fa8; outline: 2px solid transparent; }
      #ys-typora-tools select { height: 34px; border: 0; border-radius: 5px; background: #fff; color: #343a42; font: inherit; padding: 4px 6px; cursor: pointer; }
      #ys-typora-tools select:hover { background: #f0f3f8; }
      #ys-typora-tools .ys-size { width: 70px; font-variant-numeric: tabular-nums; }
      #ys-typora-tools .ys-heading { width: 100px; }
      #ys-typora-tools .ys-page-width { width: 139px; }
      #ys-typora-tools .ys-page-input { width:100%; height:34px; padding:5px 8px; margin:8px 0; border:1px solid #cbd5e1; border-radius:5px; font:inherit; color:#334155; background:#fff; }
      #ys-typora-tools .ys-page-error { margin:4px 0 8px; color:#b42335; font-size:12px; }
      #ys-typora-tools .ys-page-actions { display:flex; justify-content:space-between; gap:8px; }
      #ys-typora-tools .ys-separator { height: 23px; border-left: 1px solid #e9ebef; margin: 0 7px; }
      #ys-typora-tools .ys-inline { font: 18px/22px Georgia,serif; }
      #ys-typora-tools .ys-color-group { display: flex; align-items: center; }
      #ys-typora-tools .ys-color-main { position: relative; font: 20px/20px Arial,sans-serif; padding-bottom: 10px; width: 33px; }
      #ys-typora-tools .ys-color-indicator { position: absolute; height: 3px; width: 18px; left: 7px; bottom: 4px; border-radius: 1px; }
      #ys-typora-tools .ys-color-arrow { min-width: 20px; width: 20px; padding: 4px 1px; color: #79818d; }
      #ys-typora-tools .ys-popup { position: absolute; left: 0; top: 58px; width: 278px; max-width:calc(100vw - 16px); max-height:calc(100vh - var(--ys-tools-bottom,49px) - 16px); overflow:auto; padding: 16px; border: 1px solid #dce4ef; border-radius: 9px; background: #fff; box-shadow: 0 10px 38px #223b6720; }
      #ys-typora-tools .ys-popup-title { color: #2c405a; font-weight: 650; margin-bottom: 12px; }
      #ys-typora-tools .ys-swatches { display: flex; gap: 4px; justify-content: space-between; }
      #ys-typora-tools .ys-swatch { display: flex; flex-direction: column; gap: 6px; align-items: center; padding: 7px; min-width: 34px; height: auto; min-height: 60px; }
      #ys-typora-tools .ys-dot { width: 20px; height: 20px; border-radius: 50%; display: block; }
      #ys-typora-tools .ys-hint { color: #8190a3; font-size: 11px; margin-top: 12px; }
      #ys-typora-tools .ys-custom { display: flex; align-items: center; gap: 10px; margin-top: 12px; padding-top: 10px; border-top: 1px solid #edf1f6; }
      #ys-typora-tools input[type=color] { width: 35px; height: 25px; padding: 0; border: 0; background: none; cursor: pointer; }
      #ys-typora-tools .ys-status { position: absolute; right: 24px; top: 58px; width: max-content; max-width: min(330px,90vw); padding: 10px 13px; background: #2b405c; color: #fff; border-radius: 8px; box-shadow: 0 5px 20px #223b6720; }
      @media screen and (max-width: 1150px) {
        #ys-typora-tools .ys-bar { height: auto; min-height: 49px; flex-wrap: wrap; overflow-x: visible; }
        body.ys-toolbar-ready:not(.megamenu-opened):not(.show-preference-panel) #write { margin-top: 132px !important; }
        body.ys-toolbar-ready:not(.megamenu-opened):not(.show-preference-panel) #typora-sidebar { top: 128px !important; }
      }
      @media print { #ys-typora-tools { display: none !important; } }
    `;
    document.head.appendChild(style);
    root = document.createElement('aside'); root.id = 'ys-typora-tools'; root.setAttribute('aria-label', '阅读与文字配色');
    const bar = document.createElement('div'); bar.className = 'ys-bar';
    headingSelect = document.createElement('select'); headingSelect.className = 'ys-heading'; headingSelect.title = '正文与标题';
    [['paragraph', '正文'], ['header1', '标题 1'], ['header2', '标题 2'], ['header3', '标题 3'], ['header4', '标题 4'], ['header5', '标题 5'], ['header6', '标题 6']].forEach(function (item) {
      const option = document.createElement('option'); option.value = item[0]; option.textContent = item[1]; headingSelect.appendChild(option);
    });
    function rememberHeading() {
      capture('cursor');
      const selection = window.getSelection(), info = selection && headingInfo(selection.anchorNode);
      headingContext = info && info.block ? { block: info.block, cursor: cursor } : null;
      headingMenuOpen = true;
    }
    headingSelect.addEventListener('mousedown', rememberHeading);
    headingSelect.addEventListener('focus', function () { if (!headingContext) rememberHeading(); });
    headingSelect.addEventListener('change', function () { applyHeading(headingSelect.value); });
    headingSelect.addEventListener('blur', function () { headingMenuOpen = false; headingContext = null; });
    headingSelect.addEventListener('keydown', function (event) { if (event.key === 'Escape') { headingMenuOpen = false; headingContext = null; } });
    bar.appendChild(headingSelect);
    sizeLabel = document.createElement('select'); sizeLabel.className = 'ys-size'; sizeLabel.title = '正文显示字号';
    [12,14,16,18,20,22,24,28,32,36,40,48].forEach(function (value) { const option = document.createElement('option'); option.value = String(value); option.textContent = value + 'px'; sizeLabel.appendChild(option); });
    sizeLabel.addEventListener('change', function () { setSize(Number(sizeLabel.value)); }); bar.appendChild(sizeLabel);
    bar.appendChild(button('A−', '缩小正文字号 · Ctrl+滚轮向下', function () { setSize(size - 1); }));
    bar.appendChild(button('A+', '放大正文字号 · Ctrl+滚轮向上', function () { setSize(size + 1); }));
    separator(bar);
    [['B','加粗','strong'], ['I','斜体','em'], ['S','删除线','del'], ['U','下划线','underline']].forEach(function (item) {
      const b = button(item[0], item[1], function () { nativeFormat(function (stylize) { stylize.toggleStyle(item[2]); }); }); b.className = 'ys-inline';
      if (item[2] === 'strong') b.style.fontWeight = '700';
      if (item[2] === 'em') b.style.fontStyle = 'italic';
      if (item[2] === 'del') b.style.textDecoration = 'line-through';
      if (item[2] === 'underline') b.style.textDecoration = 'underline';
      bar.appendChild(b);
    });
    separator(bar);
    colorControl(bar, 'foreground', 'A', '应用当前文字颜色 · Ctrl+Alt+C');
    colorControl(bar, 'background', '▱', '应用当前背景颜色 · Ctrl+Alt+H');
    separator(bar);
    [['☷','无序列表','ul'], ['≡','有序列表','ol'], ['☑','任务列表','tasklist'], ['❞','引用','blockquote']].forEach(function (item) {
      bar.appendChild(button(item[0], item[1], function () { nativeFormat(function (stylize) { stylize.toggleIndent(item[2]); }); }));
    });
    separator(bar);
    bar.appendChild(button('⌘','链接', function () { nativeFormat(function (stylize) { stylize.toggleStyle('link'); }); }));
    bar.appendChild(button('</>','行内代码', function () { nativeFormat(function (stylize) { stylize.toggleStyle('code'); }); }));
    bar.appendChild(button('—','分割线', function () { nativeFormat(function (stylize) { stylize.insertBlock('hr'); }); }));
    separator(bar);
    const localSize = document.createElement('select'); localSize.title = '只改变选中文字的字号';
    [['','局部字号'],['14','14px'],['16','16px'],['18','18px'],['20','20px'],['24','24px'],['28','28px'],['32','32px'],['36','36px']].forEach(function (item) { const option = document.createElement('option'); option.value = item[0]; option.textContent = item[1]; localSize.appendChild(option); });
    localSize.addEventListener('mousedown', function () { capture(); });
    localSize.addEventListener('change', function () { if (localSize.value) rewriteInline({'font-size':localSize.value + 'px'}, null, '已设置局部字号'); localSize.value = ''; }); bar.appendChild(localSize);
    const clear = document.createElement('select'); clear.title = '只清除选中文字的颜色或格式';
    [['','清除'],['foreground','文字颜色'],['background','背景颜色'],['all','全部格式']].forEach(function (item) { const option = document.createElement('option'); option.value = item[0]; option.textContent = item[1]; clear.appendChild(option); });
    clear.addEventListener('mousedown', function () { capture(); });
    clear.addEventListener('change', function () { if (clear.value) rewriteInline(null, clear.value, '已清除选区格式'); clear.value = ''; }); bar.appendChild(clear);
    bar.appendChild(button('取样','复制光标所在文字的格式', takeFormat));
    bar.appendChild(button('格式刷','将取样格式应用到选中文字 · Ctrl+Alt+V', paintFormat));
    const paragraph = document.createElement('select'); paragraph.title = '设置当前段落的对齐、行距和缩进';
    [['','段落'],['left','左对齐'],['center','居中'],['right','右对齐'],['justify','两端对齐'],['indent','首行缩进'],['no-indent','取消首行缩进'],['1.5','行距 1.5'],['1.8','行距 1.8'],['2','行距 2.0'],['2.2','行距 2.2'],['more','增加列表缩进'],['less','减少列表缩进']].forEach(function (item) { const option = document.createElement('option'); option.value = item[0]; option.textContent = item[1]; paragraph.appendChild(option); });
    paragraph.addEventListener('mousedown', function () { capture(); });
    paragraph.addEventListener('change', function () {
      const value = paragraph.value; paragraph.value = '';
      if (!value) return;
      if (value === 'more' || value === 'less') { nativeFormat(function () { const ed = editor(); ed.UserOp[value === 'more' ? 'moreIndent' : 'lessIndent'](ed); }); return; }
      if (/^(left|center|right|justify)$/.test(value)) paragraphStyle({'text-align':value});
      else if (value === 'indent' || value === 'no-indent') paragraphStyle({'text-indent':value === 'indent' ? '2em' : '0'});
      else paragraphStyle({'line-height':value});
    }); bar.appendChild(paragraph);
    pageSelect = document.createElement('select'); pageSelect.className = 'ys-page-width'; pageSelect.title = '阅读页宽：随窗口适配或自定义，不改变打印纸张'; pageSelect.setAttribute('aria-label', '阅读页宽');
    [['auto','页宽 · 自适应'],['920px','页宽 · 920px'],['1200px','页宽 · 1200px'],['current','当前自定义页宽'],['custom','自定义页宽…']].forEach(function (item) {
      const option = document.createElement('option'); option.value = item[0]; option.textContent = item[1]; pageSelect.appendChild(option);
      if (item[0] === 'current') pageCustomOption = option;
    });
    pageSelect.addEventListener('change', function () {
      if (pageSelect.value === 'custom') openPageWidth();
      else { setPageWidth(pageSelect.value); pagePopup.hidden = true; }
    }); bar.appendChild(pageSelect);
    pagePopup = document.createElement('div'); pagePopup.className = 'ys-popup ys-page-popup'; pagePopup.hidden = true; pagePopup.setAttribute('aria-label', '自定义阅读页宽');
    const pageTitle = document.createElement('label'); pageTitle.className = 'ys-popup-title'; pageTitle.textContent = '自定义阅读页宽'; pageTitle.htmlFor = 'ys-page-width-input'; pagePopup.appendChild(pageTitle);
    pageInput = document.createElement('input'); pageInput.id = 'ys-page-width-input'; pageInput.className = 'ys-page-input'; pageInput.type = 'text'; pageInput.maxLength = 12; pageInput.placeholder = '例如 1400px 或 90%'; pageInput.setAttribute('aria-label', '页面宽度'); pagePopup.appendChild(pageInput);
    pageInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); applyPageWidth(); } });
    pageError = document.createElement('div'); pageError.className = 'ys-page-error'; pageError.hidden = true; pageError.textContent = '请输入 320–7680px 或 30–100%'; pageError.setAttribute('role', 'alert'); pagePopup.appendChild(pageError);
    const pageActions = document.createElement('div'); pageActions.className = 'ys-page-actions';
    pageActions.appendChild(button('恢复自适应', '随编辑区域的可用宽度适配', function () { setPageWidth('auto'); pagePopup.hidden = true; pageSelect.focus(); }));
    pageActions.appendChild(button('应用', '应用阅读页宽并记住选择', applyPageWidth)); pagePopup.appendChild(pageActions);
    const pageHint = document.createElement('div'); pageHint.className = 'ys-hint'; pageHint.textContent = '百分比相对编辑区；窄窗口自动收缩。高度随内容延伸，设置只影响本机阅读。'; pagePopup.appendChild(pageHint);
    popup = document.createElement('div'); popup.className = 'ys-popup'; popup.hidden = true;
    heading = document.createElement('div'); heading.className = 'ys-popup-title'; popup.appendChild(heading);
    swatches = document.createElement('div'); swatches.className = 'ys-swatches';
    popup.appendChild(swatches);
    const custom = document.createElement('label'); custom.className = 'ys-custom'; custom.textContent = '自选颜色';
    picker = document.createElement('input'); picker.type = 'color';
    picker.addEventListener('change', function () { applyColor(picker.value); }); custom.appendChild(picker); popup.appendChild(custom);
    const hint = document.createElement('div'); hint.className = 'ys-hint'; hint.textContent = '先选中一段正文 · Ctrl+Z 撤销'; popup.appendChild(hint);
    renderPalette();
    status = document.createElement('div'); status.className = 'ys-status'; status.hidden = true; status.setAttribute('role', 'status');
    root.appendChild(popup); root.appendChild(status); root.appendChild(bar); root.appendChild(pagePopup); document.body.appendChild(root);
    // Native sidebar/editor shortcuts must not consume keys used by controls.
    ['keydown','keyup','keypress'].forEach(function (name) { root.addEventListener(name,function (event) {
      if(event.target.closest && event.target.closest('input,select,textarea') && (!(event.ctrlKey||event.metaKey)||/^[acvxyz]$/i.test(event.key||'')))event.stopPropagation();
    }); });
    document.body.classList.add('ys-toolbar-ready'); updateIndicators();
    // Typora changes these body classes when opening its file menu or preferences.
    // Observe only the view state, never editor text or document descendants.
    let editorView = isEditorView();
    new MutationObserver(function () {
      const active = isEditorView();
      if (active === editorView) return;
      editorView = active;
      if (!active) {
        saved = null; cursor = null; headingContext = null; headingMenuOpen = false;
        popup.hidden = true; pagePopup.hidden = true; status.hidden = true;
      }
      root.dispatchEvent(new Event('ys-editor-viewchange'));
    }).observe(document.body, {attributes:true,attributeFilter:['class']});
    document.addEventListener('selectionchange', function () { capture(); });
    window.addEventListener('resize', function () { if (!pagePopup.hidden) positionPagePopup(); }, {passive:true});
    document.addEventListener('mousedown', function (event) {
      if (!root.contains(event.target)) popup.hidden = true;
      if (!pagePopup.contains(event.target) && event.target !== pageSelect) pagePopup.hidden = true;
    });
    window.addEventListener('keydown', function (event) {
      if (!isEditorView()) return;
      if (event.key === 'Escape') { popup.hidden = true; pagePopup.hidden = true; updatePageSelect(); }
      if (event.target && event.target.closest && event.target.closest('input,select,textarea') && !event.target.closest('#write,#typora-source,.typora-sourceview')) return;
      if (!event.ctrlKey || !event.altKey || event.shiftKey || event.metaKey || event.isComposing || event.repeat) return;
      const key = String(event.key || '').toLowerCase();
      if (event.code === 'KeyV' || key === 'v') { event.preventDefault(); event.stopImmediatePropagation(); paintFormat(); return; }
      const mode = event.code === 'KeyC' || key === 'c' || event.keyCode === 67 ? 'foreground'
        : event.code === 'KeyH' || key === 'h' || event.keyCode === 72 ? 'background' : null;
      if (!mode) return;
      event.preventDefault(); event.stopImmediatePropagation(); applyCurrent(mode);
    }, true);
    let lastWheel = 0;
    window.addEventListener('wheel', function (event) {
      if (!isEditorView()) return;
      if (!event.ctrlKey || event.altKey || !event.deltaY) return;
      const target = event.target && event.target.nodeType === 1 ? event.target : event.target.parentElement;
      if (!target || !target.closest('#write,#typora-source,.typora-sourceview')) return;
      event.preventDefault(); event.stopImmediatePropagation();
      const now = Date.now();
      if (now - lastWheel < 45) return;
      lastWheel = now; setSize(size + (event.deltaY < 0 ? 1 : -1));
    }, { capture: true, passive: false });
    setSize(size);
    setPageWidth(pageWidth);
    capture();
    if (scriptUrl) {
      ['typora-structure.js','typora-tables.js','typora-caret.js','typora-lists.js','typora-files.js','typora-math.js'].forEach(function (name) {
        const extension = document.createElement('script'); extension.src = new URL(name, scriptUrl).href;
        document.head.appendChild(extension);
      });
    }
    return true;
  }
  let tries = 0;
  const timer = setInterval(function () { if (mount() || ++tries > 240) clearInterval(timer); }, 250);
}());
