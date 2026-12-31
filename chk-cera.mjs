// Las siete verificaciones de la escena 1 de "La cera justa".
import { chromium } from 'playwright';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1152, height: 720 } });
const abrir = async () => { await p.goto('file:///workspace/emperatriz/cera/index.html'); await p.evaluate(() => localStorage.removeItem('cera.repisa')); await p.reload(); };
const S = () => p.evaluate(() => window.CERA.estado());
const repisa = () => p.evaluate(() => window.CERA.repisa());
const texto = sel => p.locator(sel).innerText();
const out = {};

await abrir();
out.inicio = await S();

// 1) 4 cera + 4 luz + comun -> 01:00 contestada
await p.evaluate(() => window.CERA.hacer(4, 4, 'comun'));
await p.evaluate(() => window.CERA.encender());
out.c1 = { estado: await S(), desenlace: await texto('#desenlace'), nota: await texto('#nota-firma') };

// 2) 3 cera + 3 luz + bueno -> 01:00 y quedan 2 cera / 1 luz
await abrir();
await p.evaluate(() => window.CERA.hacer(3, 3, 'bueno'));
out.c2antes = await S();
await p.evaluate(() => window.CERA.encender());
out.c2 = { estado: await S(), desenlace: await texto('#desenlace') };

// 3) 3 cera + 3 luz + comun -> 00:00 sin contestar
await abrir();
await p.evaluate(() => window.CERA.hacer(3, 3, 'comun'));
await p.evaluate(() => window.CERA.encender());
out.c3 = { desenlace: await texto('#desenlace'), nota: await texto('#nota-firma'), estado: await S() };

// 4) deshacer una vela de 3 devuelve 1 cera y 0 luz
await abrir();
await p.evaluate(() => window.CERA.hacer(3, 3, 'comun'));
const antesDeshacer = await S();
await p.evaluate(() => window.CERA.deshacer());
out.c4 = { antes: antesDeshacer, despues: await S() };

// 5) la repisa guarda nombre y hora y sobrevive a la recarga
await abrir();
await p.evaluate(() => window.CERA.hacer(4, 4, 'comun'));
await p.evaluate(() => window.CERA.encender());
const r1 = await repisa();
await p.reload();
const r2 = await repisa();
out.c5 = { antes: r1, despues: r2, huecos: await p.locator('#huecos .epigrafe').allInnerTexts() };

// 7) a 375 no scrollea de costado y los tres numeros se leen
await p.setViewportSize({ width: 375, height: 812 });
await abrir();
out.c7 = await p.evaluate(() => ({
  scrollH: document.documentElement.scrollWidth - innerWidth,
  hora: document.getElementById('hora').textContent,
  luz: document.getElementById('luz').textContent,
  cera: document.getElementById('cera').textContent,
  cortados: ['hora', 'luz', 'cera', 'pabilos'].map(id => {
    const e = document.getElementById(id);
    return e.scrollWidth > e.clientWidth + 1 ? id : null;
  }).filter(Boolean),
}));
await p.screenshot({ path: '/downloads/cera-375.png' });
await p.setViewportSize({ width: 1152, height: 720 });
await abrir();
await p.evaluate(() => window.CERA.hacer(4, 4, 'comun'));
await p.screenshot({ path: '/downloads/cera-1152.png' });
console.log(JSON.stringify(out, null, 1));
await b.close();
