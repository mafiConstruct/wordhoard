import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1000, height: 1000 } });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
await p.goto('file:///workspace/emperatriz/wh/index.html');
await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.__copied = t; } } }));

const playOne = async seed => {
  await p.evaluate(s => {
    const inp = document.querySelector('#entrada-siembra');
    inp.value = s; inp.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('#comenzar').click();
  }, seed);
  await p.waitForTimeout(300);
  return p.evaluate(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const beds = () => [...document.querySelectorAll('#camas > .cama')];
    const modo = m => document.querySelector('button[data-modo="' + m + '"]');
    for (let night = 0; night < 15; night++) {
      const fin = document.querySelector('#pantalla-final');
      if (fin && !fin.classList.contains('escondido')) break;
      for (let i = 0; i < 9; i++) {
        const bd = beds(); if (bd[i].querySelector('.palabra')) continue;
        modo('plantar').click(); const s2 = document.querySelector('#bolsa .semilla'); if (!s2) break; s2.click(); bd[i].click(); await sleep(15);
      }
      for (let i = 0; i < 9; i++) {
        const bd = beds(); if (!bd[i].querySelector('.palabra')) continue;
        modo('regar').click(); bd[i].click(); await sleep(10);
      }
      document.querySelector('#noche').click(); await sleep(90);
    }
    return document.querySelector('#pantalla-final').classList.contains('escondido') ? null : document.querySelector('#final-clave').textContent;
  });
};

const a = await playOne('shelf-a');
await p.click('#otra-siembra');
await p.waitForTimeout(400);
const bb = await playOne('shelf-b');
const before = await p.evaluate(() => JSON.parse(localStorage.getItem('wordhoard.thaws') || '[]').map(e => e.code + ':' + e.title));
await p.click('#estante-final .estante-copiar');
await p.waitForTimeout(200);
const copied = await p.evaluate(() => window.__copied || '');
await p.evaluate(() => { window.confirm = () => true; });
await p.click('#estante-final .estante-vaciar');
await p.waitForTimeout(200);
const emptied = await p.evaluate(() => JSON.parse(localStorage.getItem('wordhoard.thaws') || '[]').length);
await p.click('#estante-final .estante-traer');
await p.fill('#estante-final .estante-texto', copied);
await p.click('#estante-final .estante-restaurar');
await p.waitForTimeout(300);
const after = await p.evaluate(() => JSON.parse(localStorage.getItem('wordhoard.thaws') || '[]').map(e => e.code + ':' + e.title));
const aviso = await p.locator('#estante-final .estante-aviso').textContent();
// pasting the same text again must not duplicate
await p.click('#estante-final .estante-traer');
await p.fill('#estante-final .estante-texto', copied);
await p.click('#estante-final .estante-restaurar');
await p.waitForTimeout(300);
const again = await p.evaluate(() => JSON.parse(localStorage.getItem('wordhoard.thaws') || '[]').length);
// a hostile paste is refused, and nothing is inserted as markup
await p.click('#estante-final .estante-traer');
await p.fill('#estante-final .estante-texto', 'WORDHOARD-SHELF-1\n[{"code":"<img src=x onerror=alert(1)>","title":"x","lines":["<b>hi</b>"]}]');
await p.click('#estante-final .estante-restaurar');
await p.waitForTimeout(200);
const hostile = await p.evaluate(() => {
  const rows = [...document.querySelectorAll('#estante-final .estante-lista .deshielo .semilla')].map(x => x.textContent);
  return { rows: rows.slice(0, 3), imgs: document.querySelectorAll('#estante-final .estante-lista img').length, strongs: document.querySelectorAll('#estante-final .estante-lista b').length };
});
const count = await p.evaluate(() => { const i = document.querySelector('#entrada-siembra'); i.value = 'shelf-a'; i.dispatchEvent(new Event('input', { bubbles: true })); return document.querySelector('#historial-semilla').textContent; });
console.log(JSON.stringify({ a, bb, before, emptied, after, same: JSON.stringify(before) === JSON.stringify(after), aviso, again, hostile, count, errs }));
await b.close();
