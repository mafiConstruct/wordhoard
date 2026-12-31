import { chromium } from 'playwright';
const b = await chromium.launch();
const out = {};
for (const h of [720, 640]) {
  const p = await b.newPage({ viewport: { width: 1100, height: h } });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 140)));
  await p.goto('file:///workspace/emperatriz/wh/index.html');
  // no shelf yet
  out['empty' + h] = {
    saludo: await p.locator('#saludo-estante').isVisible(),
    texto: await p.locator('#saludo-estante').textContent(),
  };
  await p.evaluate(() => {
    localStorage.setItem('wordhoard.thaws', JSON.stringify([
      { code: 'a', at: '2026-12-28T10:00:00.000Z', local: '28 Dec, 10:00', title: 'Just enough', metric: 2, value: 5, bloomed: 5, grafts: 0, lines: ['«ivy»'] },
      { code: 'b', at: '2026-12-28T11:00:00.000Z', local: '28 Dec, 11:00', title: 'The hoard sings', metric: 2, value: 8, bloomed: 8, grafts: 1, lines: ['«bark»'] },
      { code: 'c', at: '2026-12-28T12:00:00.000Z', local: '28 Dec, 12:00', title: 'Almost nothing', metric: 2, value: 2, bloomed: 2, grafts: 0, lines: ['«salt»'] },
    ]));
  });
  await p.reload();
  await p.waitForTimeout(2200); // the intro animates in
  const box = await p.locator('#comenzar').boundingBox();
  out['with' + h] = {
    saludo: await p.locator('#saludo-estante').isVisible(),
    texto: await p.locator('#saludo-estante').textContent(),
    begin: box,
    beginFits: box ? box.y + box.height <= h : null,
    seedEmpty: await p.locator('#entrada-siembra').inputValue(),
    errs,
  };
  await p.screenshot({ path: '/downloads/wh-saludo-' + h + '.png' });
  await p.close();
}
console.log(JSON.stringify(out, null, 0));
await b.close();
