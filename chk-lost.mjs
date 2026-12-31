import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1000, height: 1000 } });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 140)));
await p.goto('file:///workspace/emperatriz/wh/index.html');
await p.evaluate(() => { const i = document.querySelector('#entrada-siembra'); i.value = 'servido-tema1'; i.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('#comenzar').click(); });
await p.waitForTimeout(300);
const out = await p.evaluate(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const beds = () => [...document.querySelectorAll('#camas > .cama')];
  const modo = m => document.querySelector('button[data-modo="' + m + '"]');
  const seen = [];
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
    [...document.querySelectorAll('#poema-en-curso .linea')].forEach(l => {
      const t = l.querySelector('.tema-verso');
      const v = l.querySelector('.verso');
      if (t && v) seen.push(t.textContent + ' :: ' + v.textContent.slice(0, 44));
    });
  }
  return {
    fin: !document.querySelector('#pantalla-final').classList.contains('escondido'),
    tags: [...document.querySelectorAll('#final-poema .tema-verso')].map(x => x.textContent),
    lines: [...document.querySelectorAll('#final-poema .verso')].map(x => x.textContent.trim().slice(0, 60)),
    strip: seen.slice(-6),
  };
});
console.log(JSON.stringify({ ...out, errs }));
await b.close();
