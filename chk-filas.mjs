import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1100, height: 900 } });
await p.goto('file:///workspace/emperatriz/wh/index.html');
await p.fill('#entrada-siembra', 'seed-2xk5l0');
await p.click('#comenzar');
const acc = () => p.evaluate(() => (document.querySelector('#acciones-restantes').textContent.match(/●/g) || []).length);
const arm = async m => p.click('#acciones button[data-modo="' + m + '"]');
const beds = p.locator('#camas > .cama');
await beds.nth(0).click();
await beds.nth(1).click();
await beds.nth(2).click();
const filas = async () => p.evaluate(() => {
  const caja = document.querySelector('#poema-en-curso');
  const lineas = [...caja.querySelectorAll('.linea')];
  const tops = lineas.map(l => l.getBoundingClientRect().top - caja.getBoundingClientRect().top);
  const pitch = tops.length > 1 ? Math.round((tops[tops.length - 1] - tops[0]) / (tops.length - 1)) : null;
  return {
    n: lineas.length, pitch,
    alto: caja.clientHeight, contenido: caja.scrollHeight,
    cortada: lineas.length ? Math.round(lineas[lineas.length - 1].getBoundingClientRect().bottom - caja.getBoundingClientRect().bottom) : null,
    fade: getComputedStyle(document.querySelector('#caja-poema .poema-fade')).opacity,
    presupuesto: document.querySelector('#presupuesto-verso').textContent,
    presupuestoFuera: !caja.contains(document.querySelector('#presupuesto-verso')),
    scrollTop: caja.scrollTop,
  };
});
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
  const f = await filas();
  if (n >= 6) console.log('noche', await p.locator('#dia').textContent(), JSON.stringify(f));
}
console.log('final', await p.locator('#dia').textContent(), JSON.stringify(await filas()));
await p.screenshot({ path: '/downloads/wh-franja-filas.png' });
await b.close();
