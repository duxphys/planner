/* Files only for me: what the docs app labels grades, keystd or scoreslip
   never reaches a student as a link, released or not (Tyler, 26 Dec). Run
   against Sync.gs, render.js and editor.js themselves. */
const fs = require('fs');
process.chdir(require('path').join(__dirname, '..'));
const {JSDOM} = require('jsdom');
const load = f => fs.readFileSync(f, 'utf8');
const gs = load('apps-script/Sync.gs');
const grab = name => {
  const i = gs.indexOf('function ' + name + '(');
  let d = 0;
  for (let k = gs.indexOf('{', i); k < gs.length; k++) {
    if (gs[k] === '{') d++;
    else if (gs[k] === '}' && --d === 0) return gs.slice(i, k + 1);
  }
};
const id = s => '1' + s + 'x'.repeat(32 - s.length);
const url = s => 'https://drive.google.com/file/d/' + id(s) + '/view?usp=drive_link';
const HEAD = ['file id', 'num', 'part', 'name', 'ver', 'role', 'tag', 'mod'];
const ROWS = [HEAD,
  [id('exam'), '00.MIDYEAR.1', '', 'Midyear Exam', '26.1', '', '', ''],
  [id('key'), '00.MIDYEAR.1', '', 'Midyear Exam', '26.1', 'key', '', ''],
  [id('std'), '00.MIDYEAR.1', '', 'Midyear Exam', '26.1', 'amta keystd', '', ''],
  [id('slip'), '00.MIDYEAR.1', '', 'Midyear Exam', '26.1', '', 'scoreslip', ''],
  [id('old'), '01.QUIZ.2', '', 'Quiz', '25.1', 'keystd', '', '']];
const tab = {getName: () => '_Files', getDataRange: () => ({getDisplayValues: () => ROWS.map(r => r.slice())})};
const section = gs.slice(gs.indexOf("/* ---------- the docs app's names"), gs.indexOf('/* ---------- store'));
const S = new Function('PropertiesService', 'SpreadsheetApp',
  ['fileId', 'linkLabel', 'shownLabel', 'neverShown', 'redactLines'].map(grab).join('\n') + section +
  '; return {docNames, neverShown, redactLines};')(
  {getScriptProperties: () => ({getProperty: () => 'DOCS'})},
  {openById: () => ({getSheetByName: n => n === '_Files' ? tab : null, getSheets: () => [tab]})});
const F = S.docNames().files;
const NAME = '00.MIDYEAR.1 - Midyear Exam v.26.1';
// [stored words, url, never shown with the list, never shown without it]
const CASES = [
  [NAME, url('exam'), false, false],
  [NAME + ' (key)', url('key'), false, false],                     // some keys are shared on purpose
  [NAME + ' (amta) (keystd).pdf', url('std'), true, true],
  [NAME + ' (scoreslip)', url('slip'), true, true],
  ['the answers', url('std'), true, false],                        // typed over: known by its id
  ['the answers', 'https://drive.google.com/open?id=' + id('slip'), true, false],
  ['last year\'s', url('old'), true, false],
  ['01.QUIZ.1 - Quiz v.26.1 (Grades)', url('unlisted'), true, true],
  ['Check Aspen (grades)', 'https://example.org/aspen', false, false]];   // not a file's name

const html = load('index.html').replace(/<link[^>]*>/g, '')
  .replace(/<script[^>]*><\/script>/g, '').replace('<script>start();</script>', '');
const dom = new JSDOM(html, {pretendToBeVisual: true});
global.window = dom.window; global.document = dom.window.document;
global.localStorage = {getItem: () => null, setItem: () => {}};
document.execCommand = () => false;
global.T = {CASES, S, F, url, NAME};
eval(load('data.js') + load('test/fixture.js') + load('render.js') + load('editor.js') + load('sync.js') + `
const miss = T.CASES.filter(([t, u, on, off]) => [neverShown(t, u, T.F), T.S.neverShown(t, u, T.F)].some(x => x !== on) ||
  [neverShown(t, u, {}), T.S.neverShown(t, u, {})].some(x => x !== off)).map(c => c[0]);
console.log('every case as listed, both sides  :', miss.length === 0, miss.join(' | '));

const line = (t, u) => [{bullet: false, private: false, spans: [{t: t, url: u, rel: true, priv: false}]}];
const sent = T.CASES.map(([t, u]) => JSON.stringify(T.S.redactLines(line(t, u), T.F)));
console.log('a released one is published as words only:', T.CASES.every((c, i) => sent[i].includes('http') === !c[2]), sent.join(' '));
console.log('and not marked as coming later    :', !sent.some(x => x.includes('held')));
console.log('students read number and name     :', sent[2].includes('"00.MIDYEAR.1 - Midyear Exam"'));

docsByFile = T.F;
loadPrefs(); wireToolbar(); wireEditor();
student = true;
console.log('the preview has no link either    :', T.CASES.every(c => /http/.test(lineHTML(line(c[0], c[1])[0])) === !c[2]));
student = false;
console.log('I still have the link, marked     :', /class="h"[^>]*Never shown to students/.test(lineHTML(line(T.CASES[2][0], T.CASES[2][1])[0])));

render();
const cell = [...document.querySelectorAll('.cell.sub[data-f]')].find(c => c.querySelector('a[data-u]'));
const tryRelease = (t, u) => {
  openCell(cell);
  const a = replaceAnchor(cell.querySelector('a[data-u]'), anchorHTML(u, false, t, true));
  showPop(a);
  document.querySelector('#pop [data-act=rel]').click();
  return [...cell.querySelectorAll('a[data-u]')].find(x => x.dataset.u === u).dataset.r;
};
console.log('releasing one is refused          :', tryRelease('the answers', T.url('std')) === '0' &&
  /Never shown to students/.test(document.getElementById('pop').textContent));
console.log('releasing the exam still works    :', tryRelease(T.NAME, T.url('exam')) === '1');
process.exit(process.exitCode || 0);
`);
