import { chromium } from 'playwright';
import fs from 'fs';

const outDir = '/workspace/emperatriz/wh/audit';
const MODE = process.env.MODE || 'tend';
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto('file:///workspace/emperatriz/wh/index.html');
await page.waitForTimeout(300);
const click = async (sel) => { try { await page.locator(sel).first().click({ force: true, timeout: 1200 }); await page.waitForTimeout(70); return true; } catch { return false; } };
const enabled = async (sel) => { try { return await page.locator(sel).first().isEnabled({ timeout: 400 }); } catch { return false; } };

await click('button:has-text("begin")');
await page.waitForTimeout(300);

// plant up to three words, then tend what can be tended each night
const plantTargets = MODE === 'neglect' ? 9 : 3;
for (let b = 0; b < plantTargets; b++) {
  const seeds = page.locator('#bolsa .semilla');
  if (await seeds.count()) await seeds.nth(Math.min(b, (await seeds.count()) - 1)).click({ force: true });
  const beds = page.locator('#camas .cama');
  if (await beds.count()) await beds.nth(b).click({ force: true });
  await page.waitForTimeout(80);
}
for (let n = 1; n <= 14; n++) {
  for (let k = 0; MODE !== 'neglect' && k < 9; k++) {
    if (await enabled('button[data-modo="regar"]')) { await click('button[data-modo="regar"]'); await page.locator('#camas .cama').nth(k).click({ force: true }).catch(() => {}); }
    if (await enabled('button[data-modo="luz"]')) { await click('button[data-modo="luz"]'); await page.locator('#camas .cama').nth(k).click({ force: true }).catch(() => {}); }
  }
  if (!(await click('button:has-text("end the night")'))) break;
  await page.waitForTimeout(200);
}

const visible = await page.locator('#pantalla-final:not(.escondido)').count();
const title = await page.locator('#final-titulo').innerText().catch(() => '');
const stats = await page.locator('#final-stats').innerText().catch(() => '');
await page.screenshot({ path: `${outDir}/10-final-${MODE}.png` });

const clicked = await click('#tarjeta-cosecha');
await page.waitForTimeout(600);
const img = page.locator('#tarjeta-img');
const src = await img.getAttribute('src');
const box = await page.locator('#tarjeta-caja').isVisible();
let bytes = 0, dims = null;
if (src && src.startsWith('data:image/png;base64,')) {
  const buf = Buffer.from(src.split(',')[1], 'base64');
  fs.writeFileSync(`${outDir}/card-${MODE}.png`, buf);
  bytes = buf.length;
  dims = await page.evaluate(async (d) => { const i = new Image(); i.src = d; await i.decode(); return { w: i.naturalWidth, h: i.naturalHeight }; }, src);
}
const dlAttr = await page.locator('#tarjeta-bajar').getAttribute('download');
await page.screenshot({ path: `${outDir}/11-final-card-${MODE}.png`, fullPage: true });

// also verify a real download fires
let downloadOk = false, dlName = '';
if (clicked) {
  const [dl] = await Promise.all([
    page.waitForEvent('download', { timeout: 4000 }).catch(() => null),
    page.locator('#tarjeta-bajar').click({ force: true }),
  ]);
  if (dl) { downloadOk = true; dlName = dl.suggestedFilename(); await dl.saveAs(`${outDir}/card-download-${MODE}.png`); }
}
const out = { finalVisible: visible > 0, title, stats: stats.replace(/\n/g, ' | '), buttonText: await page.locator('#tarjeta-cosecha').innerText(), cardBoxVisible: box, dataUrlBytes: bytes, dims, downloadAttr: dlAttr, downloadOk, dlName, errors };
fs.writeFileSync(`${outDir}/card-report-${MODE}.json`, JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
await browser.close();
