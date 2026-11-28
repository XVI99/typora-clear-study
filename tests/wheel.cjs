// Exercise the actual extension's wheel event handler in an isolated DOM fixture.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
class Element {
  constructor(tag) { this.tagName = tag; this.children = []; this.listeners = {}; const classes = new Set(); this.classList = {add(name) {classes.add(name)},remove(name) {classes.delete(name)},contains(name) {return classes.has(name)}}; this.style = { setProperty: (key, value) => { this.style[key] = value; } }; }
  get options() { return this.children; }
  getBoundingClientRect() { return {left: 500}; }
  set textContent(value) { this._textContent = value; this.children = []; }
  get textContent() { return this._textContent || ''; }
  appendChild(element) { this.children.push(element); return element; }
  setAttribute() {}
  addEventListener(type, handler, options) { this.listeners[type] = { handler, options }; }
  dispatchEvent() {}
  focus() {}
  select() {}
}
let tick, now = 1000;
const memory = new Map();
const write = new Element('div');
const document = {
  documentElement: new Element('html'), head: new Element('head'), body: new Element('body'),
  createElement: tag => new Element(tag), addEventListener() {}, getElementById: id => id === 'write' ? write : null,
};
const window = { innerWidth: 1280, getSelection: () => null, File: { editor: { selection: {}, UserOp: {}, sourceView: {} } }, addEventListener(type, handler, options) { this[type] = { handler, options }; } };
const context = { window, document, localStorage: { getItem: k => memory.get(k), setItem: (k,v) => memory.set(k,v) }, console,
  Date: { now: () => now }, Event: class {constructor(type) {this.type=type}}, MutationObserver: class { observe() {} }, setInterval: fn => { tick = fn; return 1; }, clearInterval() {}, setTimeout() {}, clearTimeout() {} };
const script = fs.readFileSync(require('node:path').join(__dirname, '../src/typora-enhancements.js'), 'utf8');
vm.runInNewContext(script, context); tick();
const wheel = (ctrl, deltaY, inside = true, alt = false) => {
  let prevented = false, stopped = false;
  const event = { ctrlKey: ctrl, altKey: alt, deltaY, target: { nodeType: 1, closest: () => inside ? write : null },
    preventDefault() { prevented = true; }, stopImmediatePropagation() { stopped = true; } };
  now += 60; window.wheel.handler(event); return { prevented, stopped };
};
assert.equal(window.YsTyporaEnhancements.fontSize, 18);
assert.equal(window.wheel.options.passive, false);
assert.deepEqual(wheel(false, -120), { prevented: false, stopped: false });
assert.equal(window.YsTyporaEnhancements.fontSize, 18);
assert.deepEqual(wheel(true, -120), { prevented: true, stopped: true });
assert.equal(window.YsTyporaEnhancements.fontSize, 19);
wheel(true, 120); assert.equal(window.YsTyporaEnhancements.fontSize, 18);
assert.equal(wheel(true, -120, false).prevented, false);
assert.equal(wheel(true, -120, true, true).prevented, false);
for (let i = 0; i < 80; i++) wheel(true, -120);
assert.equal(window.YsTyporaEnhancements.fontSize, 48);
for (let i = 0; i < 80; i++) wheel(true, 120);
assert.equal(window.YsTyporaEnhancements.fontSize, 12);
const root = document.body.children[0], bar = root.children[2];
bar.children[1].value = '18'; bar.children[1].listeners.change.handler();
assert.equal(window.YsTyporaEnhancements.fontSize, 18);
assert.equal(memory.get('ys.typora.editor-font-size.v1'), '18');
assert.equal(document.documentElement.style['--ys-editor-font-size'], '18px');
console.log('PASS: Ctrl+wheel direction, normal scrolling, scope, bounds, font reset and persistence');

let selected = '**重点文字**';
const cm = {
  hasFocus: () => true, getSelection: () => selected, getCursor: side => ({ line: 0, ch: side === 'from' ? 0 : selected.length }),
  getRange: () => selected, setSelection() {}, replaceSelection: text => { selected = text; }, focus() {}, refresh() {},
};
window.File.editor.sourceView = { inSourceMode: true, cm };
window.File.editor.writingArea = { getAttribute: () => 'true' };
const popup = root.children[0], swatches = popup.children[1];
const shortcut = (letter, changes = {}) => {
  let prevented = false, stopped = false;
  const event = { ctrlKey: true, altKey: true, key: letter.toLowerCase(), code: 'Key' + letter.toUpperCase(),
    preventDefault() { prevented = true; }, stopImmediatePropagation() { stopped = true; }, ...changes };
  window.keydown.handler(event); return { prevented, stopped };
};
assert.deepEqual(shortcut('c'), { prevented: true, stopped: true });
assert.equal(selected, '<span style="color:#c43d4b">**重点文字**</span>');
assert.equal(popup.hidden, true);
shortcut('h');
assert.equal(popup.hidden, true);
assert.equal(selected, '<span style="background-color:#fff0b7"><span style="color:#c43d4b">**重点文字**</span></span>');
const groups = bar.children.filter(element => element.className === 'ys-color-group');
groups[0].children[1].listeners.click.handler();
assert.equal(popup.hidden, false);
assert.equal(popup.children[0].textContent, '给选中的文字上色');
assert.equal(swatches.children.length, 6);
swatches.children[4].listeners.click.handler();
assert.match(selected, /color:#285fa8/);
assert.match(selected, /background-color:#fff0b7/);
assert.ok(!selected.includes('#c43d4b'));
assert.ok(selected.includes('**重点文字**'));
assert.equal((selected.match(/<span\b/g) || []).length, (selected.match(/<\/span>/g) || []).length);
groups[1].children[1].listeners.click.handler();
assert.equal(popup.children[0].textContent, '给选中的文字加背景色');
swatches.children[4].listeners.click.handler();
assert.match(selected, /background-color:#dbeafe/);
assert.match(selected, /color:#285fa8/);
assert.ok(!selected.includes('#fff0b7'));
assert.deepEqual(shortcut('h', { altKey: false }), { prevented: false, stopped: false });
assert.deepEqual(shortcut('c', { repeat: true }), { prevented: false, stopped: false });
selected = '新的选区'; shortcut('c');
assert.equal(selected, '<span style="color:#285fa8">新的选区</span>');
assert.equal(popup.hidden, true);
assert.deepEqual(JSON.parse(memory.get('ys.typora.colors.v1')), {foreground: '#285fa8', background: '#dbeafe'});
assert.equal(groups[0].children[0].children[0].style.background, '#285fa8');
assert.equal(groups[1].children[0].children[0].style.background, '#dbeafe');
console.log('PASS: Direct Ctrl+Alt+C/H without popup, split color controls, recoloring, combined styles and current-color persistence');
for (const mode of ['megamenu-opened', 'show-preference-panel']) {
  document.body.classList.add(mode);
  const beforeText = selected, beforeSize = window.YsTyporaEnhancements.fontSize;
  assert.deepEqual(shortcut('c'), {prevented:false,stopped:false});
  assert.deepEqual(shortcut('h'), {prevented:false,stopped:false});
  assert.deepEqual(shortcut('v'), {prevented:false,stopped:false});
  assert.deepEqual(wheel(true, -120), {prevented:false,stopped:false});
  assert.equal(selected, beforeText); assert.equal(window.YsTyporaEnhancements.fontSize, beforeSize);
  document.body.classList.remove(mode);
}
console.log('PASS: File menu and preferences leave document shortcuts and zoom untouched');

const api = window.YsTyporaEnhancements;
const pageSelect = bar.children.find(element => element.className === 'ys-page-width');
assert.equal(api.pageWidth, 'auto');
assert.equal(document.documentElement.style['--ys-page-width'], 'none');
for (const width of ['920px', '1200px', '1400px', '90%', '30%', '100%', '320px', '7680px']) {
  assert.equal(api.setPageWidth(width), true);
  assert.equal(api.pageWidth, width);
  assert.equal(memory.get('ys.typora.page-width.v1'), width);
  assert.equal(document.documentElement.style['--ys-page-width'], width);
}
for (const invalid of ['29%', '101%', '319px', '7681px', '-1px', '920', '50vw', 'calc(100%)', 'Infinitypx']) {
  assert.equal(api.setPageWidth(invalid), false);
  assert.equal(api.pageWidth, '7680px');
}
assert.equal(api.setPageWidth(' 85 % '), true);
assert.equal(api.pageWidth, '85%');
assert.equal(pageSelect.value, '85%');
assert.equal(api.setPageWidth('auto'), true);
assert.equal(pageSelect.value, 'auto');
assert.equal(document.documentElement.style['--ys-page-width'], 'none');
api.setPageWidth('85%');
const reloadedWindow = { ...window, YsTyporaEnhancements: undefined };
vm.runInNewContext(script, { ...context, window: reloadedWindow }); tick();
assert.equal(reloadedWindow.YsTyporaEnhancements.pageWidth, '85%');
reloadedWindow.YsTyporaEnhancements.setPageWidth('auto');
console.log('PASS: Page width presets, custom pixels/percentages, persistence, invalid input and reset');
