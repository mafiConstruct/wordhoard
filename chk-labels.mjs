import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 900, height: 1200 } });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 140)));
await p.goto('file:///workspace/emperatriz/wh/index.html');
await p.evaluate(() => {
  const original = VERBO.newGame;
  VERBO.newGame = code => {
    const s = original('label-fixture');
    s.poem = ['dew', 'ivy', 'salt'];
    s.bloomed = 3;
    s.bloomRecords = [
      { word: 'dew', grafted: false, theme: 'tide' },
      { word: 'ivy', grafted: false, theme: 'leaf' },
      { word: 'salt', grafted: false, theme: 'tide' },
    ];
    s.lost = ['a', 'b', 'c'];
    s.taughtLamp = true;
    return s;
  };
});
await p.click('#comenzar');
const strip = await p.evaluate(() => [...document.querySelectorAll('#poema-en-curso .linea')].map(l => {
  const t = l.querySelector('.tema-verso');
  const v = l.querySelector('.verso');
  return (t ? t.textContent : '(sin)') + ' :: ' + (v ? v.textContent : '');
}));
for (let i = 0; i < 15; i++) {
  if (await p.locator('#pantalla-final').isVisible()) break;
  await p.locator('#noche').press('Enter');
}
await p.waitForTimeout(500);
const thaw = await p.evaluate(() => ({
  tags: [...document.querySelectorAll('#final-poema .tema-verso')].map(x => x.textContent),
  lines: [...document.querySelectorAll('#final-poema .verso')].map(x => x.textContent.trim().slice(0, 50)),
  pista: document.querySelectorAll('#final-stats .pista-lampara').length,
}));
console.log(JSON.stringify({ strip, thaw, errs }));
await b.close();
