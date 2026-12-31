import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1100, height: 900 } });
await p.goto('file:///workspace/emperatriz/wh/index.html');
await p.evaluate(() => {
  const rare = VERBO.RARE.slice(0, 6);
  const original = VERBO.newGame;
  VERBO.newGame = code => {
    const state = original(code || 'rows-fixture');
    state.poem = rare.concat(['ivy']);
    state.bloomed = state.poem.length;
    state.bloomRecords = state.poem.map((word, i) => ({ word, grafted: i === state.poem.length - 1, scarred: i === 0 }));
    return state;
  };
});
await p.fill('#entrada-siembra', 'rows-fixture');
await p.click('#comenzar');
await p.waitForTimeout(400);
const info = await p.evaluate(() => {
  const caja = document.querySelector('#poema-en-curso');
  const lineas = [...caja.querySelectorAll('.linea')];
  const tops = lineas.map(l => l.getBoundingClientRect().top - caja.getBoundingClientRect().top);
  const ultima = lineas[lineas.length - 1];
  const u = ultima.getBoundingClientRect(), c = caja.getBoundingClientRect();
  return {
    n: lineas.length,
    pitch: tops.length > 1 ? Math.round((tops[tops.length - 1] - tops[0]) / (tops.length - 1)) : null,
    alto: caja.clientHeight, contenido: caja.scrollHeight,
    ultimaMitadCortada: u.top < c.bottom - 1 && u.bottom > c.bottom + 1,
    fade: getComputedStyle(document.querySelector('#caja-poema .poema-fade')).opacity,
    clase: document.querySelector('#caja-poema').className,
    presupuesto: document.querySelector('#presupuesto-verso').textContent,
    presupuestoDentro: caja.contains(document.querySelector('#presupuesto-verso')),
    scrollTop: caja.scrollTop,
  };
});
console.log(JSON.stringify(info));
await p.screenshot({ path: '/downloads/wh-franja-7filas.png' });
await b.close();
