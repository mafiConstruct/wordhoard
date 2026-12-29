// La franja lee el verso cerrado por su tema y dice cuántas palabras le faltan
// al verso abierto. Un verso lleva dos palabras y cierra cuando las dos son de
// la misma familia o cuando junta 16 letras.
import { chromium } from 'playwright';

let fallas = 0;
const chk = (ok, nombre, extra) => {
  if (!ok) fallas++;
  console.log((ok ? 'ok   ' : 'FAIL ') + nombre, ok ? '' : JSON.stringify(extra));
};

const b = await chromium.launch();
for (const vp of [{ width: 1152, height: 720 }, { width: 375, height: 720 }]) {
  const p = await b.newPage({ viewport: vp });
  await p.goto('file:///workspace/emperatriz/wh/index.html');
  await p.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original('strip-read');
      const porTema = {};
      for (const w of VERBO.LEXICON) {
        const t = VERBO.themeOf(w, state);
        (porTema[t] = porTema[t] || []).push(w);
      }
      let par = null, otro = null;
      for (const t of Object.keys(porTema)) {
        const g = porTema[t];
        for (let i = 0; i < g.length && !par; i++) {
          for (let j = i + 1; j < g.length; j++) {
            if (VERBO.familyOf(g[i]) === VERBO.familyOf(g[j])) { par = [g[i], g[j]]; break; }
          }
        }
      }
      for (const t of Object.keys(porTema)) {
        const w = porTema[t].find(x => par && !par.includes(x));
        if (w) { otro = w; break; }
      }
      const ws = par ? par.concat([otro]) : ['kettle'];
      state.poem = ws.slice();
      state.bloomed = ws.length;
      state.bloomRecords = ws.map(w => ({ word: w, grafted: false }));
      window.__estado = state;
      return state;
    };
  });
  await p.click('#comenzar');
  await p.waitForTimeout(350);
  const info = await p.evaluate(() => {
    const caja = document.querySelector('#poema-en-curso');
    const gv = VERBO.groupVerses(window.__estado || { poem: [], bloomRecords: [] });
    return {
      presupuesto: (document.querySelector('#presupuesto-texto') || {}).textContent || '',
      tags: [...caja.querySelectorAll('.tema-verso')].map(e => e.textContent.trim()),
      versos: [...caja.querySelectorAll('.verso')].map(e => e.textContent.trim()),
      cerrados: gv.closedCount,
      desborde: document.documentElement.scrollWidth - innerWidth,
    };
  });
  const palabrasDe = l => (l.match(/«[^»]+»/g) || []).map(x => x.slice(1, -1));
  const lineas = info.versos.filter(l => /^«[^»]+»(?:, «[^»]+»)*$/.test(l));
  chk(info.cerrados >= 1, vp.width + ' dos palabras de la misma familia cierran el verso', info);
  chk(lineas.some(l => palabrasDe(l).length === 2), vp.width + ' un verso lleva dos palabras', lineas);
  chk(/more word/.test(info.presupuesto), vp.width + ' la franja dice cuántas palabras faltan', info.presupuesto);
  const abierto = lineas.find(l => palabrasDe(l).length === 1);
  chk(!abierto || info.tags.some(t => /more word/.test(t)), vp.width + ' el verso abierto lo dice en su etiqueta', info.tags);
  chk(info.desborde === 0, vp.width + ' nada se desborda de ancho', info.desborde);
  console.log(vp.width, JSON.stringify(info));
  await p.close();
}
await b.close();
console.log(fallas ? 'FALLAS: ' + fallas : 'ALL OK');
process.exit(fallas ? 1 : 0);
