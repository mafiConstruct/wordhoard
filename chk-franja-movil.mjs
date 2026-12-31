// On a phone the strip must not leave the screen: one column, the poem at full
// width, the budget line under it, and the same 46px of poem.
import { chromium } from 'playwright';

const b = await chromium.launch();
for (const vp of [{ width: 375, height: 812 }, { width: 375, height: 720 }, { width: 1152, height: 720 }]) {
  const p = await b.newPage({ viewport: vp });
  await p.goto('file:///workspace/emperatriz/wh/index.html');
  await p.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original('strip-read');
      const ws = ['kettle', 'lantern', 'ember', 'acorn', 'crow', 'husk'];
      state.poem = ws.slice();
      state.bloomed = ws.length;
      state.bloomRecords = ws.map(w => ({ word: w, grafted: false }));
      return state;
    };
  });
  await p.click('#comenzar');
  await p.waitForTimeout(350);
  const info = await p.evaluate(() => {
    const caja = document.querySelector('#caja-poema');
    const r = e => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), right: Math.round(b.right) }; };
    const poema = document.querySelector('#poema-en-curso');
    const pres = document.querySelector('#presupuesto-verso');
    const izq = document.querySelector('#presupuesto-texto');
    const der = document.querySelector('#hoard-linea');
    return {
      vw: innerWidth,
      franjaScroll: caja.scrollWidth, franjaClient: caja.clientWidth,
      franja: r(caja),
      poema: r(poema), poemaAlto: poema.clientHeight, poemaScrollTop: poema.scrollTop,
      pres: r(pres), izq: { r: r(izq), t: izq.textContent }, der: { r: r(der), t: der.textContent },
      poemaScroll: poema.scrollWidth, poemaClient: poema.clientWidth,
      primeraLinea: (() => { const l = poema.querySelector('.linea'); if (!l) return null; const b = l.getBoundingClientRect(); const c = poema.getBoundingClientRect(); return { h: Math.round(b.height), cabe: b.bottom <= c.bottom + 0.5, txt: l.textContent.trim() }; })(),
      dentro: [poema, pres].every(e => { const b = e.getBoundingClientRect(); const c = caja.getBoundingClientRect(); return b.left >= c.left - 0.5 && b.right <= c.right + 0.5; }),
      cortado: [izq, der].map(e => e.scrollWidth > e.clientWidth + 1),
      lineas: poema.querySelectorAll('.linea').length,
      tags: [...poema.querySelectorAll('.tema-verso')].map(e => e.textContent.trim()),
      accTop: Math.round(document.querySelector('#caja-acciones').getBoundingClientRect().top),
      desborde: document.documentElement.scrollWidth - innerWidth,
    };
  });
  console.log(vp.width + 'x' + vp.height, JSON.stringify(info));
  await p.screenshot({ path: '/downloads/wh-movil-' + vp.width + 'x' + vp.height + '.png' });
  await p.close();
}
await b.close();
