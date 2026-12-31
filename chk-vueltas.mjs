import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 900, height: 1100 } });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 140)));
await p.goto('file:///workspace/emperatriz/wh/index.html');
await p.evaluate(() => {
  const mk = (code, lines, value) => ({ code, at: '2026-12-28T1' + value + ':00:00.000Z', local: '28 Dec', title: 'Just enough', metric: 2, value, bloomed: lines.length, grafts: 0, lines });
  localStorage.setItem('wordhoard.thaws', JSON.stringify([
    mk('e1', ['«ember», «salt»', '«ember» stood in the frost and lived.'], 5),
    mk('e2', ['«ember», «dew»'], 6),
    mk('e3', ['«ember», «salt», «ivy»'], 7),
  ]));
});
await p.reload();
await p.click('#estante .deshielo');
await p.waitForTimeout(200);
const texto = await p.locator('#estante .poema-leido').first().innerText();
const vuelve = await p.locator('#estante .poema-leido .vuelve').allTextContents();
console.log(JSON.stringify({ texto, vuelve, errs }));
await p.screenshot({ path: '/downloads/wh-vueltas.png' });
await b.close();
