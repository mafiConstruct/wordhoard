import { chromium } from 'playwright';
const b = await chromium.launch();
for (const vp of [{ width: 1152, height: 720 }, { width: 375, height: 720 }]) {
  const p = await b.newPage({ viewport: vp });
  await p.goto('file:///workspace/emperatriz/wh/index.html');
  await p.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original(code || 'hoard-fixture');
      state.poem = ['ember', 'ivy', 'owl', 'elm', 'bark', 'salt'];
      state.bloomed = 6;
      state.bloomRecords = state.poem.map(word => ({ word, grafted: false }));
      return state;
    };
  });
  await p.click('#comenzar');
  await p.waitForTimeout(350);
  const info = await p.evaluate(() => {
    const r = s => { const e = document.querySelector(s); const b = e.getBoundingClientRect(); return { y: Math.round(b.y), h: Math.round(b.height), x: Math.round(b.x), w: Math.round(b.width) }; };
    const franja = document.querySelector('#caja-poema');
    const pres = document.querySelector('#presupuesto-verso');
    return {
      franjaAlto: Math.round(franja.getBoundingClientRect().height),
      poemaAlto: Math.round(document.querySelector('#poema-en-curso').getBoundingClientRect().height),
      presupuesto: pres.innerText.replace(/\n/g, ' | '),
      presupuestoAlto: Math.round(pres.getBoundingClientRect().height),
      izquierda: r('#presupuesto-texto'), derecha: r('#hoard-linea'),
      acciones: r('#caja-acciones'),
      desborde: document.documentElement.scrollWidth - window.innerWidth,
      scrollbar: getComputedStyle(document.querySelector('#poema-en-curso')).scrollbarWidth,
    };
  });
  console.log(vp.width, JSON.stringify(info));
  await p.screenshot({ path: '/downloads/wh-hoard-linea-' + vp.width + '.png' });
  await p.close();
}
await b.close();
