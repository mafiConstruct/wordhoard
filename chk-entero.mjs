// The 3x3 board has to stand whole next to the actions: nine beds above the
// fold at 1152x720, three equal rows, one notice line per bed.
import { chromium } from 'playwright';

const fixture = () => {
  const original = VERBO.newGame;
  VERBO.newGame = code => {
    const s = original(code || 'grid-fixture');
    s.pouch = ['ember', 'ivy', 'owl', 'elm', 'bark', 'salt'];
    s.actions = 12;
    ['ember', 'ivy', 'owl', 'elm', 'bark', 'salt'].forEach((w, i) => VERBO.plantAt(s, i, w));
    s.beds.forEach(b => { if (b) { b.age = 2; b.water = 0; } });
    s.forecast = 2; // frost tonight: every unsheltered bed gets its notice
    s.actions = 3;
    return s;
  };
};

const medir = () => {
  const r = e => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), bottom: Math.round(b.bottom) }; };
  const camas = [...document.querySelectorAll('#camas > .cama')];
  const cortado = sel => camas.map((c, i) => {
    const e = c.querySelector(sel);
    if (!e || !e.textContent.trim()) return null;
    return e.scrollWidth > e.clientWidth + 1 ? i + 1 : null;
  }).filter(Boolean);
  const filas = [0, 1, 2].map(f => Math.round(camas[f * 3].getBoundingClientRect().height));
  return {
    franja: Math.round(document.querySelector('#caja-poema').getBoundingClientRect().height),
    poema: Math.round(document.querySelector('#poema-en-curso').getBoundingClientRect().height),
    accionesTop: Math.round(document.querySelector('#caja-acciones').getBoundingClientRect().top),
    camas: camas.map(r),
    filas,
    filasIguales: filas[0] === filas[1] && filas[1] === filas[2],
    ultimaCama: r(camas[8]),
    dentroDePantalla: camas.every(c => c.getBoundingClientRect().bottom <= innerHeight + 0.5),
    avisos: camas.map(c => (c.querySelector('.aviso-helada, .aviso-sed') || {}).textContent || ''),
    titulos: camas.map(c => c.title || ''),
    cortadosPalabra: cortado('.palabra'),
    cortadosEstado: cortado('.estado'),
    cortadosAviso: cortado('.aviso-helada, .aviso-sed'),
    plantasDentro: camas.map(c => {
      const pl = c.querySelector('.planta');
      if (!pl) return true;
      const a = c.getBoundingClientRect(), b = pl.getBoundingClientRect();
      return b.top >= a.top - 0.5 && b.bottom <= a.bottom + 0.5;
    }),
    desbordeH: document.documentElement.scrollWidth - innerWidth,
    desbordeV: document.documentElement.scrollHeight - innerHeight,
    presupuesto: document.querySelector('#presupuesto-verso').innerText.replace(/\n/g, ' | '),
  };
};

const b = await chromium.launch();
for (const vp of [{ width: 1152, height: 720 }, { width: 375, height: 720 }]) {
  const p = await b.newPage({ viewport: vp });
  await p.goto('file:///workspace/emperatriz/wh/index.html');
  await p.evaluate(fixture);
  await p.click('#comenzar');
  await p.waitForTimeout(400);
  const info = await p.evaluate(medir);
  // the longest notice strings the game can print must still fit one line
  const largos = await p.evaluate(() => {
    const camas = [...document.querySelectorAll('#camas > .cama')];
    const av = camas[0].querySelector('.aviso-helada, .aviso-sed');
    const out = {};
    for (const txt of ['the frost would take it (−4)', 'the frost will bite tonight (−3)', 'it will go thirsty tonight (−1)']) {
      av.textContent = txt;
      out[txt] = { sw: av.scrollWidth, cw: av.clientWidth };
    }
    const est = camas[0].querySelector('.estado');
    out.estado = { sw: est.scrollWidth, cw: est.clientWidth, txt: est.textContent };
    return out;
  });
  info.largos = largos;
  console.log(vp.width, JSON.stringify(info));
  await p.screenshot({ path: '/downloads/wh-entero-' + vp.width + '.png', fullPage: false });
  await p.close();
}
await b.close();
