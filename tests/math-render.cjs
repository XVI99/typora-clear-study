'use strict';
// Use the installed vendor engine without committing or altering vendor files.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {pathToFileURL} = require('node:url');
const {spawnSync} = require('node:child_process');
const args = process.argv.slice(2);
function option(name) { const index = args.indexOf(name); return index < 0 ? null : args[index + 1]; }
const typora = option('--typora');
if (!typora) throw Error('Usage: node tests/math-render.cjs --typora D:\\Typora [--browser path-to-msedge.exe]');
const browser = option('--browser') || [process.env['ProgramFiles(x86)'], process.env.ProgramFiles]
  .filter(Boolean).map(base => path.join(base, 'Microsoft/Edge/Application/msedge.exe')).find(fs.existsSync);
if (!browser || !fs.existsSync(browser)) throw Error('Microsoft Edge was not found. Specify --browser.');
const archive = path.join(path.resolve(typora), 'resources/app/lib.asar');
const data = fs.readFileSync(archive);
const tree = JSON.parse(data.subarray(16, 16 + data.readUInt32LE(12)).toString('utf8'));
const entry = tree.files && tree.files.MathJax;
if (!entry || !entry.files) throw Error('The installed lib.asar has no MathJax directory.');
const output = fs.mkdtempSync(path.join(os.tmpdir(), 'typora-clear-study-math-'));
const engine = path.join(output, 'MathJax');
const contentOffset = 8 + data.readUInt32LE(4);
let files = 0;
function extract(node, segments) {
  for (const [name, item] of Object.entries(node.files)) {
    if (!name || name === '.' || name === '..' || /[\\/:]/.test(name)) throw Error('Invalid archive member path.');
    const relative = [...segments, name];
    const target = path.join(engine, ...relative);
    if (item.files) { extract(item, relative); continue; }
    if (item.link) throw Error('Linked vendor entries are unsupported.');
    fs.mkdirSync(path.dirname(target), {recursive: true});
    if (item.unpacked) {
      fs.copyFileSync(path.join(archive + '.unpacked', 'MathJax', ...relative), target);
    } else {
      const offset = contentOffset + Number(item.offset), size = Number(item.size);
      if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(size) || size < 0 || offset < contentOffset || offset + size > data.length)
        throw Error('Invalid archive entry bounds.');
      fs.writeFileSync(target, data.subarray(offset, offset + size));
    }
    files++;
  }
}
extract(entry, []);
function decode(text) {
  return text.replace(/&(?:quot|amp|lt|gt|apos|#\d+|#x[\da-f]+);/gi, token => {
    const entities = {'&quot;':'"','&amp;':'&','&lt;':'<','&gt;':'>','&apos;':"'"};
    return entities[token] || String.fromCodePoint(parseInt(token.slice(token[2] === 'x' ? 3 : 2, -1), token[2] === 'x' ? 16 : 10));
  });
}
const reports = [], reportPath = path.join(output, 'report.json');
const fixtures = ['math.browser.html', 'math-rich.browser.html', 'math-auto.browser.html',
  'math-auto.browser.html?edited=1', 'math-render.browser.html', 'math-render.browser.html?late=1',
  'editor.browser.html', 'sort-caret.browser.html', 'sort-caret.browser.html?reload=1'];
for (const fixture of fixtures) {
  const [filename, query] = fixture.split('?');
  const url = pathToFileURL(path.join(__dirname, filename));
  if (query) url.search = query;
  if (filename === 'math-render.browser.html') url.searchParams.set('mathjax', pathToFileURL(engine).href + '/');
  const run = spawnSync(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--user-data-dir=' + path.join(output, 'browser-profile'), '--window-size=1366,1000',
    '--virtual-time-budget=25000', '--dump-dom', url.href], {encoding:'utf8', timeout:60000, maxBuffer:64*1024*1024, windowsHide:true});
  const match = (run.stdout || '').match(/<pre id="results">([\s\S]*?)<\/pre>/);
  let report;
  try { if (!match || !match[1]) throw Error(run.error ? run.error.message : 'No browser test result.'); report = JSON.parse(decode(match[1])); }
  catch (error) { report = {passed:false, error:error.message}; }
  reports.push({fixture, ...report});
  fs.writeFileSync(reportPath, JSON.stringify({extractedFiles:files, reports}, null, 2));
  console.log((report.passed ? 'PASS ' : 'FAIL ') + fixture);
  if (!report.passed) { console.error(report.error || JSON.stringify(report.cases && report.cases.filter(item => !item.passed))); break; }
}
console.log('Report: ' + reportPath);
process.exitCode = reports.length === fixtures.length && reports.every(item => item.passed) ? 0 : 1;
