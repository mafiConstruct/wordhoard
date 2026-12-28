import { chromium } from 'playwright';
import fs from 'fs';

const url = process.env.WH_URL || 'file:///workspace/emperatriz/wh/index.html';
const outDir = process.env.WH_OUT || '/workspace/emperatriz/wh/audit';
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto(url);
await page.waitForTimeout(400);

const report = { url, errors, steps: [] };
const save = () => fs.writeFileSync(`${outDir}/report.json`, JSON.stringify(report, null, 2));

async function metrics() {
  return page.evaluate(() => {
    const vw = innerWidth, vh = innerHeight;
    const small = [], tiny = [];
    const seen = new Set();
    for (const el of document.querySelectorAll('button, a, summary, .semilla, .cama')) {
      const r = el.getBoundingClientRect(), st = getComputedStyle(el);
      if (!r.width || !r.height || st.visibility === 'hidden' || st.display === 'none') continue;
      if (r.width < 44 || r.height < 44) small.push({ t: (el.innerText || el.className || el.tagName).trim().slice(0, 34), w: Math.round(r.width), h: Math.round(r.height), dis: el.disabled === true });
    }
    for (const el of document.querySelectorAll('body *')) {
      const txt = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ').trim();
      if (!txt) continue;
      const r = el.getBoundingClientRect(), st = getComputedStyle(el);
      if (!r.width || !r.height || st.visibility === 'hidden' || st.display === 'none') continue;
      const fs = parseFloat(st.fontSize);
      if (fs < 12 && !seen.has(txt)) { seen.add(txt); tiny.push({ t: txt.slice(0, 34), fs }); }
    }
    return { vw, vh, overflowX: document.documentElement.scrollWidth - vw, scrollH: document.documentElement.scrollHeight, small, tiny };
  });
}
async function snap(name, label) {
  await page.screenshot({ path: `${outDir}/${name}.png` });
  const m = await metrics();
  report.steps.push({ name, label, overflowX: m.overflowX, scrollH: m.scrollH, smallCount: m.small.length, small: m.small.slice(0, 20), tinyCount: m.tiny.length, tiny: m.tiny.slice(0, 12) });
  console.log(name, 'overflow', m.overflowX, 'small', m.small.length, 'tiny', m.tiny.length);
  save();
}
const click = async (sel) => { try { await page.locator(sel).first().click({ force: true, timeout: 1500 }); await page.waitForTimeout(90); return true; } catch { return false; } };
const enabled = async (sel) => { try { return await page.locator(sel).first().isEnabled({ timeout: 500 }); } catch { return false; } };

await snap('01-title', 'portada');
await click('button:has-text("begin")');
await page.waitForTimeout(400);
await snap('02-night1', 'noche 1');

await click('#bolsa .semilla');
await click('#camas .cama:not(.congelada)');
await snap('03-plant', 'tras plantar');

for (let night = 1; night <= 14; night++) {
  if (await enabled('button[data-modo="regar"]')) { await click('button[data-modo="regar"]'); await click('#camas .cama'); }
  if (await enabled('button[data-modo="luz"]')) { await click('button[data-modo="luz"]'); await click('#camas .cama'); }
  if (night === 3) await snap('04-mid', `noche ${night}`);
  if (!(await click('button:has-text("end the night")'))) { report.stuckAt = night; break; }
  await page.waitForTimeout(220);
}
await snap('05-final', 'final');
report.finalText = (await page.locator('body').innerText()).slice(-900);
report.errors = errors;
save();
await browser.close();
