import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1000, height: 900 } });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 140)));
await p.goto('file:///workspace/emperatriz/wh/index.html');
await p.fill('#entrada-siembra', 'aviso-1');
await p.click('#comenzar');
const beds = p.locator('#camas > .cama');
// two words in the same row
for (const i of [3, 4]) {
  await p.click('button[data-modo="plantar"]');
  await p.locator('#bolsa .semilla').first().click();
  await beds.nth(i).click();
}
await p.click('button[data-modo="regar"]');
await beds.nth(3).click();
await p.waitForTimeout(200);
console.log(JSON.stringify({ guia: await p.locator('#guia').textContent(), errs }));
await p.screenshot({ path: '/downloads/wh-aviso-fila.png' });
await b.close();
