import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1000, height: 1100 } });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
const url = 'file:///workspace/emperatriz/wh/index.html';
const estado = async () => p.evaluate(() => ({
  dia: document.querySelector('#dia').textContent,
  acc: document.querySelector('#acciones-restantes').textContent,
  camas: [...document.querySelectorAll('#camas > .cama')].map(b => ({
    w: (b.querySelector('.palabra') || {}).textContent || '',
    e: (b.querySelector('.estado') || {}).textContent || '',
    cls: b.className,
  })),
  franja: document.querySelector('#poema-en-curso').innerText,
  save: !!localStorage.getItem('wordhoard.run'),
}));

await p.goto(url);
await p.fill('#entrada-siembra', 'resume-1');
await p.click('#comenzar');
await p.waitForTimeout(200);

// four nights of ordinary care, then a fifth dawn
for (let n = 0; n < 4; n++) {
  await p.evaluate(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const beds = () => [...document.querySelectorAll('#camas > .cama')];
    const modo = m => document.querySelector('#acciones button[data-modo="' + m + '"]');
    for (let i = 0; i < 2; i++) {
      const bd = beds(); if (bd[i].querySelector('.planta')) continue;
      modo('plantar').click();
      const s = document.querySelector('#semillas > .semilla'); if (!s) break;
      s.click(); bd[i].click(); await sleep(20);
    }
    modo('regar').click(); beds()[0].click(); await sleep(20);
    modo('luz').click(); beds()[0].click(); await sleep(20);
    document.querySelector('#noche').click(); await sleep(150);
  });
}
const antes = await estado();
await p.screenshot({ path: '/downloads/wh-cont-before.png' });

await p.reload();
await p.waitForTimeout(300);
const textoBoton = (await p.locator('#continuar').textContent()) || '';
const visible = await p.locator('#continuar').isVisible();
await p.click('#continuar');
await p.waitForTimeout(400);
const despues = await estado();
await p.screenshot({ path: '/downloads/wh-cont-after.png' });

const mismo = antes.dia === despues.dia
  && antes.acc === despues.acc
  && JSON.stringify(antes.camas) === JSON.stringify(despues.camas)
  && antes.franja === despues.franja;

// walk to the thaw and check the save goes away on its own
await p.evaluate(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  while (!document.querySelector('#pantalla-final') || document.querySelector('#pantalla-final').classList.contains('escondido')) {
    if (document.querySelector('#app').inert) break;
    document.querySelector('#noche').click(); await sleep(120);
  }
});
await p.waitForTimeout(300);
const trasFinal = await p.evaluate(() => ({
  final: !document.querySelector('#pantalla-final').classList.contains('escondido'),
  save: localStorage.getItem('wordhoard.run'),
}));
await p.reload(); await p.waitForTimeout(300);
const botonTrasFinal = await p.locator('#continuar').isHidden();

// a new seed replaces the run instead of stacking
await p.fill('#entrada-siembra', 'resume-2');
await p.click('#comenzar');
await p.waitForTimeout(150);
await p.locator('#camas > .cama').first().click();
await p.waitForTimeout(100);
const nuevo = await p.evaluate(() => JSON.parse(localStorage.getItem('wordhoard.run')));
console.log(JSON.stringify({ antes: { ...antes, save: antes.save }, textoBoton, visible, mismo, despues: { dia: despues.dia, acc: despues.acc, franja: despues.franja }, trasFinal, botonTrasFinal, nuevo, errs }, null, 1));
await b.close();
