/* Preserve explicit TeX boundaries before Markdown can interpret their contents. */
(function (root, factory) {
  'use strict';
  const math = factory();
  if (typeof module === 'object' && module.exports) module.exports = math;
  if (root && root.document) math.mount(root);
}(typeof window === 'object' ? window : null, function () {
  'use strict';
  function escaped(text, at) {
    let count = 0; while (at > 0 && text[--at] === '\\') count++;
    return count % 2 === 1;
  }
  function closing(text, token, start) {
    let at = start;
    while ((at = text.indexOf(token, at)) >= 0) {
      if (!escaped(text, at)) return at;
      at += token.length;
    }
    return -1;
  }
  function normalize(source) {
    if (typeof source !== 'string') throw new TypeError('Expected Markdown text');
    const newline = source.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
    let text = '', converted = 0, protectedMath = 0, i = 0;
    const warnings = [];
    while (i < source.length) {
      const lineStart = i === 0 || source[i - 1] === '\n';
      if (lineStart) {
        const fence = /^( {0,3})(`{3,}|~{3,})[^\r\n]*(?:\r?\n|$)/.exec(source.slice(i));
        if (fence) {
          const rest = source.slice(i + fence[0].length), marker = fence[2][0], size = fence[2].length;
          const end = new RegExp('^ {0,3}' + marker + '{' + size + ',}[ \\t]*(?:\\r?\\n|$)', 'm').exec(rest);
          const length = end ? fence[0].length + end.index + end[0].length : source.length - i;
          text += source.slice(i, i + length); i += length; continue;
        }
        // Indented Markdown code also remains literal.
        const code = /^(?: {4}|\t)[^\r\n]*(?:\r?\n|$)/.exec(source.slice(i));
        if (code) { text += code[0]; i += code[0].length; continue; }
      }
      if (source[i] === '`' && !escaped(source, i)) {
        const run = /^`+/.exec(source.slice(i))[0];
        let end = source.indexOf(run, i + run.length);
        while (end >= 0 && (source[end - 1] === '`' || source[end + run.length] === '`')) end = source.indexOf(run, end + run.length);
        if (end >= 0) { text += source.slice(i, end + run.length); i = end + run.length; continue; }
      }
      if (source[i] === '$' && !escaped(source, i)) {
        const token = source[i + 1] === '$' ? '$$' : '$', end = closing(source, token, i + token.length);
        if (end >= 0) {
          const body = source.slice(i + token.length, end);
          if (token === '$$' || (!/[\r\n]/.test(body) && /\\[a-zA-Z]+|[_^=]/.test(body))) {
            text += source.slice(i, end + token.length); i = end + token.length; protectedMath++; continue;
          }
        }
      }
      if (source[i] === '\\' && !escaped(source, i) && /[[(]/.test(source[i + 1] || '')) {
        const display = source[i + 1] === '[', token = display ? '\\]' : '\\)', end = closing(source, token, i + 2);
        if (end < 0) { warnings.push('unmatched-delimiter'); text += source[i++]; continue; }
        const body = source.slice(i + 2, end);
        const prefix = source.slice(source.lastIndexOf('\n', i - 1) + 1, i);
        const lineEnd = source.indexOf('\n', end + 2), suffix = source.slice(end + 2, lineEnd < 0 ? source.length : lineEnd);
        if ((display && (!/^ {0,3}$/.test(prefix) || !/^[ \t\r]*$/.test(suffix))) || (!display && /[\r\n]|(?<!\\)\$/.test(body))) {
          warnings.push('unsupported-context'); text += source.slice(i, end + 2); i = end + 2; continue;
        }
        if (display) text += '$$' + (/^\r?\n/.test(body) ? '' : newline) + body + (/\r?\n$/.test(body) ? '' : newline) + prefix + '$$';
        else text += '$' + body + '$';
        converted++; protectedMath++; i = end + 2; continue;
      }
      text += source[i++];
    }
    return {text:text, converted:converted, protectedMath:protectedMath, warnings:warnings};
  }
  function mount(win) {
    const api = win.YsTyporaEnhancements, write = win.document.getElementById('write');
    if (!api || !write || api.math) return;
    api.math = {normalize:normalize};
    win.document.addEventListener('paste', function (event) {
      const editor = win.File && win.File.editor, data = event.clipboardData, target = event.target;
      if (event.defaultPrevented || !api.isEditorView() || !editor || win.File.isLocked || write.getAttribute('contenteditable') === 'false' || editor.sourceView.inSourceMode || !data || !target.closest || !target.closest('#write') || target.closest('.CodeMirror,.md-fences,.md-math-block,.md-htmlblock,input,textarea')) return;
      const markdown = data.getData('text/markdown'), plain = markdown || data.getData('text/plain');
      if (!plain || plain.length > 1000000) return;
      const result = normalize(plain);
      if (!result.protectedMath) return;
      const wholeFormula = result.protectedMath === 1 && /^\s*(?:\\\[[\s\S]*\\\]|\$\$[\s\S]*\$\$|\\\([^\r\n]*\\\))\s*$/.test(plain);
      // Mixed rich text is left to the native importer; its styles are not discarded.
      if (!markdown && data.getData('text/html') && !wholeFormula) {
        api.notify('含公式的富文本请使用“复制 Markdown 源码”，以保留下标和运算符'); return;
      }
      try {
        event.preventDefault(); event.stopImmediatePropagation();
        editor.writingArea.focus(); editor.insertText(result.text);
        api.notify('已按公式源码粘贴 · Ctrl+Z 撤销');
      } catch (error) { api.notify('公式粘贴失败，可撤销后重试：' + (error.message || '未知错误')); }
    }, true);
  }
  return {normalize:normalize, mount:mount};
}));
