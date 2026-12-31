import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 900, height: 1200 } });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 140)));
const run = async (seed, plantOne) => {
  await p.goto('file:///workspace/emperatriz/wh/index.html');
  await p.evaluate(s => { const i = document.querySelector('#entrada-siembra'); i.value = s; i.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('#comenzar').click(); }, seed);
  await p.waitForTimeout(250);
  return p.evaluate(async one => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const beds = () => [...document.querySelectorAll('#camas > .cama')];
    const modo = m => document.querySelector('button[data-modo="' + m + '"]');
    for (let n = 0; n < 15; n++) {
      const fin = document.querySelector('#pantalla-final');
      if (fin && !fin.classList.contains('escondido')) break;
      const idx = one ? [0] : [0, 1];
      for (const i of idx) { const bd = beds(); if (bd[i].querySelector('.palabra')) continue; modo('plantar').click(); const s = document.querySelector('#bolsa .semilla'); if (!s) break; s.click(); bd[i].click(); await sleep(15); }
      for (const i of idx) { const bd = beds(); if (!bd[i].querySelector('.palabra')) continue; modo('regar').click(); bd[i].click(); await sleep(10); }
      if (!one && n === 0) { modo('luz').click(); beds()[0].click(); await sleep(10); }
      document.querySelector('#noche').click(); await sleep(90);
    }
    await sleep(300);
    return {
      fin: !document.querySelector('#pantalla-final').classList.contains('escondido'),
      tags: [...document.querySelectorAll('#final-poema .tema-verso')].map(x => x.textContent),
      lines: [...document.querySelectorAll('#final-poema .verso')].map(x => x.textContent.trim().slice(0, 46)),
      pista: [...document.querySelectorAll('#final-stats .pista-lampara')].map(x => x.textContent),
      stats: document.querySelector('#final-stats').textContent.slice(0, 80),
    };
  }, plantOne);
};
const narrow = await run('rot-narrow', true);
const wide = await run('rot-wide', false);
console.log(JSON.stringify({ narrow, wide, errs }));
await b.close();
