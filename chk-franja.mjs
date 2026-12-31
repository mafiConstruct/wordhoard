import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1100, height: 820 } });
await p.goto('file:///workspace/emperatriz/wh/index.html');
await p.fill('#entrada-siembra', 'seed-2xk5l0');
await p.click('#comenzar');
const rects = async () => {
  const o = {};
  for (const m of ['plantar', 'regar', 'luz', 'abrigar', 'injertar', 'podar']) o[m] = await p.locator('#acciones button[data-modo="' + m + '"]').boundingBox();
  o.noche = await p.locator('#noche').boundingBox();
  return o;
};
const franja = async () => (await p.locator('#caja-poema').boundingBox()).height;
const primero = await rects(), f1 = await franja();
const acc = () => p.evaluate(() => (document.querySelector('#acciones-restantes').textContent.match(/●/g) || []).length);
const arm = async m => p.click('#acciones button[data-modo="' + m + '"]');
const beds = p.locator('#camas > .cama');
await beds.nth(0).click();
await beds.nth(1).click();
await beds.nth(2).click();
for (let n = 0; n < 11; n++) {
  if (await p.locator('#pantalla-final').isVisible()) break;
  if (await acc() > 0) { await arm('regar'); await beds.nth(0).click(); }
  if (await acc() > 0) {
    await arm('abrigar');
    for (const i of [0, 1, 2]) {
      const aria = (await beds.nth(i).getAttribute('aria-label')) || '';
      if (await acc() > 0 && /frost threatens/.test(aria)) await beds.nth(i).click();
    }
  }
  if (await acc() > 0) { await arm('luz'); await beds.nth(0).click(); }
  await p.click('#noche');
  if (await acc() > 0) {
    await arm('plantar');
    for (const i of [0, 1, 2]) {
      const aria = (await beds.nth(i).getAttribute('aria-label')) || '';
      if (await acc() > 0 && aria.includes('empty')) await beds.nth(i).click();
    }
  }
}
const despues = await rects(), f2 = await franja();
const versos = await p.locator('#poema-en-curso .verso').count();
console.log(JSON.stringify({
  dia: await p.locator('#dia').textContent(), versos,
  franja: [f1, f2], iguales: JSON.stringify(primero) === JSON.stringify(despues),
  plant: [primero.plantar.y, despues.plantar.y], noche: [primero.noche.y, despues.noche.y],
}));
await p.screenshot({ path: '/downloads/wh-franja-noche.png' });
await b.close();
