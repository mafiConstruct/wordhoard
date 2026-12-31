import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 375, height: 720 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const url = 'file:///workspace/emperatriz/wh/index.html';
await p.goto(url);
await p.evaluate(() => {
  const mk = (code, lines, value) => ({ code, at: '2026-12-28T1' + value + ':00:00.000Z', local: '28 Dec', title: 'Just enough', metric: 2, value, bloomed: lines.length, grafts: 0, lines });
  localStorage.setItem('wordhoard.thaws', JSON.stringify([
    mk('e1', ['«ember», «salt»', '«ember» stood in the frost and lived.'], 5),
    mk('e2', ['«ember», «dew»'], 6),
    mk('e3', ['«ember», «salt», «ivy»'], 7),
  ]));
  localStorage.setItem('wordhoard.run', JSON.stringify({ code: 'resume-1', actions: [['p',0,'rain'],['p',1,'bark'],['w',0],['n'],['w',0],['n'],['w',0],['n'],['w',0],['n']], echoes: { b:{}, w:{}, g:{} } }));
});
await p.reload();
await p.waitForTimeout(400);
const desborde = await p.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }));
const boton = await p.locator('#continuar').boundingBox();
const entra = await p.locator('#entrada-siembra').boundingBox();
console.log('titulo', JSON.stringify({ desborde, boton, entra }));
await p.screenshot({ path: '/downloads/wh-movil-titulo.png' });
await p.locator('#estante .deshielo').nth(0).click();
await p.waitForTimeout(300);
const kb = await p.locator('#estante .kept-before').first().boundingBox();
const desborde2 = await p.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }));
console.log('estante', JSON.stringify({ kb, desborde2 }));
await p.screenshot({ path: '/downloads/wh-movil-estante.png' });
await p.locator('#estante .deshielo').nth(0).click();
await p.click('#continuar');
await p.waitForTimeout(400);
for (let n = 0; n < 14; n++) { if (await p.locator('#pantalla-final').isVisible()) break; await p.click('#noche'); }
await p.waitForTimeout(500);
const linea = await p.locator('#final-stats').innerText();
const desborde3 = await p.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }));
console.log('final', JSON.stringify({ linea, desborde3 }));
await p.screenshot({ path: '/downloads/wh-movil-final.png' });
await b.close();
