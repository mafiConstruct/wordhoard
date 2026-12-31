// The coach line must read whole: no clipping, no scrollbar, at both widths.
import { chromium } from 'playwright';

const fixture = () => {
  const original = VERBO.newGame;
  VERBO.newGame = code => {
    const s = original(code || 'guia-fixture');
    s.pouch = ['ember', 'ivy', 'owl', 'elm', 'bark', 'salt'];
    s.actions = 12;
    ['ember', 'ivy', 'owl', 'elm', 'bark', 'salt'].forEach((w, i) => VERBO.plantAt(s, i, w));
    s.beds.forEach(b => { if (b) { b.age = 2; b.water = 0; } });
    s.forecast = 2;
    s.actions = 3;
    return s;
  };
};

const b = await chromium.launch();
for (const vp of [{ width: 1152, height: 720 }, { width: 375, height: 812 }, { width: 375, height: 720 }]) {
  const p = await b.newPage({ viewport: vp });
  await p.goto('file:///workspace/emperatriz/wh/index.html');
  await p.evaluate(fixture);
  await p.click('#comenzar');
  await p.waitForTimeout(400);
  const info = await p.evaluate(() => {
    const g = document.querySelector('#guia');
    const cs = getComputedStyle(g);
    const r = e => { const b = e.getBoundingClientRect(); return { y: Math.round(b.y), h: Math.round(b.height), bottom: Math.round(b.bottom) }; };
    const camas = [...document.querySelectorAll('#camas > .cama')];
    return {
      guia: { ...r(g), sh: g.scrollHeight, ch: g.clientHeight, ow: g.offsetWidth, cw: g.clientWidth, overflow: cs.overflowY, maxH: cs.maxHeight },
      barra: g.offsetWidth - g.clientWidth,
      txt: g.innerText.trim(),
      franja: Math.round(document.querySelector('#caja-poema').getBoundingClientRect().height),
      poema: Math.round(document.querySelector('#poema-en-curso').getBoundingClientRect().height),
      accTop: Math.round(document.querySelector('#caja-acciones').getBoundingClientRect().top),
      maxBottom: Math.max(...camas.map(c => Math.round(c.getBoundingClientRect().bottom))),
      bolsa: r(document.querySelector('#bolsa')),
      desbordeH: document.documentElement.scrollWidth - innerWidth,
    };
  });
  console.log(vp.width + 'x' + vp.height, JSON.stringify(info));
  await p.screenshot({ path: '/downloads/wh-guia-' + vp.width + 'x' + vp.height + '.png' });
  await p.close();
}
await b.close();
