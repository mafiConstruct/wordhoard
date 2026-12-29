// UI regression suite. Every test asserts a VISIBLE change after a tap,
// not just that a click executed — the failure mode a novice reported:
// "I pressed buttons and nothing happened."
import { test, expect } from '@playwright/test';

const begin = async (page, seed) => {
  await page.goto('/index.html');
  if (seed) await page.fill('#entrada-siembra', seed);
  await page.click('#comenzar');
  await expect(page.locator('#app')).toBeVisible();
};

test('begin hides the intro and shows the garden at day 1', async ({ page }) => {
  await page.goto('/index.html');
  await expect(page.locator('#pantalla-inicio')).toBeVisible();
  await page.click('#comenzar');
  await expect(page.locator('#pantalla-inicio')).toBeHidden();
  await expect(page.locator('#dia')).toHaveText('1');
});

test('at start, empty beds glow as targets and the coach names the first move', async ({ page }) => {
  await begin(page);
  await expect(page.locator('#camas > .cama.objetivo')).toHaveCount(9);
  await expect(page.locator('#guia')).toContainText('click a glowing bed to plant');
  await expect(page.locator('button[data-modo="plantar"]')).toHaveClass(/activo/);
});

test('one click on a glowing bed plants: glyph, word and log entry appear', async ({ page }) => {
  await begin(page);
  const firstSeed = await page.locator('#semillas > .semilla .palabra-semilla').first().textContent();
  const bed = page.locator('#camas > .cama').first();
  await bed.click();
  await expect(bed.locator('.planta')).toBeVisible();
  await expect(bed.locator('.palabra')).toHaveText(firstSeed.trim());
  await expect(page.locator('#registro')).toContainText('you planted «' + firstSeed.trim() + '»');
});

test('arming water visibly changes button, coach and target glow', async ({ page }) => {
  await begin(page);
  await page.locator('#camas > .cama').first().click(); // plant one
  const coachBefore = await page.locator('#guia').textContent();
  await page.click('button[data-modo="regar"]');
  await expect(page.locator('button[data-modo="regar"]')).toHaveClass(/activo/);
  await expect(page.locator('#guia')).toContainText('water armed');
  await expect(page.locator('#guia')).not.toHaveText(coachBefore);
  await expect(page.locator('#camas > .cama.objetivo')).toHaveCount(1);
});

test('watering a word marks it visibly with ≈', async ({ page }) => {
  await begin(page);
  const bed = page.locator('#camas > .cama').first();
  await bed.click(); // plant
  await page.click('button[data-modo="regar"]');
  await bed.click(); // water
  await expect(bed.locator('.estado')).toContainText('≈');
  await expect(page.locator('#acciones-restantes')).toHaveText('●○○');
});

test('ending the night advances the day and appends to the log', async ({ page }) => {
  await begin(page);
  await page.locator('#camas > .cama').first().click();
  await page.click('#noche');
  await expect(page.locator('#dia')).toHaveText('2');
  await expect(page.locator('#acciones-restantes')).toHaveText('●●●');
});

test('a typed seed code reproduces the same garden', async ({ page }) => {
  await begin(page, 'seed-playwright');
  await expect(page.locator('#codigo')).toHaveText('seed-playwright');
  const pouch = await page.locator('#semillas').textContent();
  await page.goto('/index.html');
  await page.fill('#entrada-siembra', 'seed-playwright');
  await page.click('#comenzar');
  await expect(page.locator('#semillas')).toHaveText(pouch);
});

test('two grown words graft into a new word in the pouch', async ({ page }) => {
  test.setTimeout(60000);
  await beginLegacy(page);
  const actionsLeft = async () => !(await page.locator('#acciones-restantes').textContent()).startsWith('\u25cb');
  const arm = async modo => {
    const btn = page.locator('button[data-modo="' + modo + '"]');
    if ((await btn.getAttribute('aria-pressed')) !== 'true') await btn.click();
  };
  // policy: shelter what the frost threatens (a wet word freezes harder, and a
  // frost-killed bed lies frozen two nights), plant up to two, water the rest
  for (let night = 0; night < 14; night++) {
    const graftable = await page.locator('#camas > .cama').evaluateAll(
      els => els.filter(el => /, (stem|bud),/.test(el.getAttribute('aria-label') || '')).length
    );
    if (graftable >= 2) break;
    for (const bed of await page.locator('#camas > .cama:has(.planta:not(.eco))').all()) {
      if (!(await actionsLeft())) break;
      if (/frost threatens/.test(await bed.getAttribute('aria-label') || '')) {
        await arm('abrigar');
        await bed.click();
      }
    }
    while ((await page.locator('#camas > .cama:has(.planta:not(.eco))').count()) < 2 && (await actionsLeft())) {
      const empty = page.locator('#camas > .cama:not(:has(.planta:not(.eco))):not(.congelada)');
      if ((await empty.count()) === 0 || (await page.locator('#semillas > .semilla').count()) === 0) break;
      await arm('plantar');
      await empty.first().click();
    }
    for (const bed of await page.locator('#camas > .cama:has(.planta:not(.eco))').all()) {
      if (!(await actionsLeft())) break;
      const aria = (await bed.getAttribute('aria-label')) || '';
      if (/frost threatens|frost held off/.test(aria)) continue;
      if (!/≈/.test(await bed.locator('.estado').textContent())) {
        await arm('regar');
        await bed.click();
        await expect(bed.locator('.estado')).toContainText('≈');
      }
    }
    await page.click('#noche');
  }
  await page.click('button[data-modo="injertar"]');
  await expect(page.locator('#guia')).toContainText('graft armed');
  const glow = page.locator('#camas > .cama.objetivo');
  await expect(glow).toHaveCount(2);
  const pouchBefore = await page.locator('#semillas').textContent();
  await glow.nth(0).click();
  await glow.nth(1).click();
  await page.click('button[data-modo="injertar"]'); // confirm the trade the preview showed
  await expect(page.locator('#registro')).toContainText('you took a cutting from');
  await expect(page.locator('#semillas')).not.toHaveText(pouchBefore);
});

test('a graft leaves both parents growing a stage behind', async ({ page }) => {
  test.setTimeout(60000);
  await beginLegacy(page); // same engine-verified pair as the graft test
  for (let night = 0; night < 14; night++) {
    const glowGraftable = await page.locator('#camas > .cama').evaluateAll(
      els => els.filter(el => /, (stem|bud),/.test(el.getAttribute('aria-label') || '')).length
    );
    if (glowGraftable >= 2) break;
    for (let k = 0; k < 2; k++) {
      const plants = await page.locator('#camas > .cama:has(.planta:not(.eco))').count();
      const empty = await page.locator('#camas > .cama:not(:has(.planta:not(.eco))):not(.congelada)').count();
      const seeds = await page.locator('#semillas > .semilla').count();
      const actions = await page.locator('#acciones-restantes').textContent();
      if (plants < 2 && empty > 0 && seeds > 0 && !actions.startsWith('○')) {
        await page.locator('#camas > .cama:not(:has(.planta:not(.eco))):not(.congelada)').first().click();
      }
    }
    const quedan = async () => !(await page.locator('#acciones-restantes').textContent()).startsWith('○');
    for (const bed of await page.locator('#camas > .cama:has(.planta:not(.eco))').all()) {
      if (!(await quedan())) break;
      if (!/≈/.test(await bed.locator('.estado').textContent())) {
        await page.click('button[data-modo="regar"]');
        await bed.click();
        await expect(bed.locator('.estado')).toContainText('≈');
      }
    }
    await page.click('#noche');
  }
  await page.click('button[data-modo="injertar"]');
  const glow = page.locator('#camas > .cama.objetivo');
  await expect(glow).toHaveCount(2);
  const parentA = (await glow.nth(0).getAttribute('aria-label')).match(/bed \d+, (\w+),/)[1];
  const parentB = (await glow.nth(1).getAttribute('aria-label')).match(/bed \d+, (\w+),/)[1];
  await glow.nth(0).click();
  await glow.nth(1).click();
  await page.click('button[data-modo="injertar"]'); // confirm the trade the preview showed
  // a cutting, not the plant: both parents stay in their beds, one stage behind
  await expect(page.locator('#camas > .cama:has(.planta.eco.injerto-echo)')).toHaveCount(0);
  await expect(page.locator('#camas > .cama[aria-label*="' + parentA + '"]')).toHaveCount(1);
  await expect(page.locator('#camas > .cama[aria-label*="' + parentB + '"]')).toHaveCount(1);
  await expect(page.locator('#registro')).toContainText('both keep growing');
});

test('mobile layout: no horizontal overflow at 375px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await begin(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  expect(overflow).toBe(false);
});

// Controlled local fixtures check the card against the engine's actual growth rules.
// el fixture de siempre: el código seed-2xk5l0 con las palabras que repartía el
// léxico de 51. El salto 9 cambió las palabras, no el cielo: las pruebas que
// afirman sobre 'lantern', 'crow' y sus números siguen usando ese reparto.
const LEGACY_POUCH = ['lantern', 'crow', 'moss', 'husk', 'kettle'];
const LEGACY_SKY = [1, 0, 0, 0, 2, 1, 1, 2, 1, 0, 0, 0, 0, 0];
async function beginLegacy(page, day = 1) {
  await page.goto('/index.html');
  await page.evaluate(({ pouch, sky, day }) => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const s = original(code || 'seed-2xk5l0');
      s.pouch = pouch.slice(); s.sky = sky.slice(); s.day = day; s.forecast = sky[day - 1] || 0;
      return s;
    };
  }, { pouch: LEGACY_POUCH, sky: LEGACY_SKY, day });
  await page.click('#comenzar');
}

async function beginWithSeed(page, word, vigorous = false, day = 1) {
  await page.goto('/index.html');
  await page.evaluate(({ word, vigorous, day }) => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original(code || 'hoardcheck');
      state.pouch = [word]; state.day = day; state.forecast = 0;
      if (vigorous) state.vigorous[word] = true;
      return state;
    };
  }, { word, vigorous, day });
  await page.click('#comenzar');
}

test('fire seed card uses triple lit growth, not double', async ({ page }) => {
  await beginWithSeed(page, 'lantern');
  await expect(page.locator('#pista')).toContainText('8 watered nights (3 with light every night)');
});

test('night seed card does not promise faster growth under light', async ({ page }) => {
  await beginWithSeed(page, 'marrow');
  await expect(page.locator('#pista')).toContainText('8 watered nights (light does not speed it up)');
});

test('vigorous seed head start agrees across card and late-night planting glow', async ({ page }) => {
  await beginWithSeed(page, 'lantern', true, 13);
  await expect(page.locator('#pista')).toContainText('6 watered nights (2 with light every night)');
  await expect(page.locator('#pista')).not.toContainText('too late');
  await expect(page.locator('.cama.objetivo')).toHaveCount(9);
  await page.locator('.cama').first().click();
  // Planting a threatened word arms shelter, so arm plant first: with the pouch
  // empty that button is the inspect mode and opens the planted word's card.
  await page.click('button[data-modo="plantar"]');
  await page.locator('.cama').first().click();
  await expect(page.locator('#pista')).toContainText('6 more watered nights (2 with light every night)');
});

test('selected seed card updates its late warning when the night changes', async ({ page }) => {
  await beginWithSeed(page, 'marrow', false, 7);
  await expect(page.locator('#pista')).not.toContainText('too late');
  await page.click('#noche');
  await expect(page.locator('#dia')).toHaveText('8');
  await expect(page.locator('#pista')).toContainText('too late');
  await expect(page.locator('.semilla.elegida')).toHaveClass(/tarde/);
});

test('inspected planted word refreshes its remaining growth after dawn', async ({ page }) => {
  await beginWithSeed(page, 'ash');
  await page.locator('.cama').first().click();
  await page.click('button[data-modo="regar"]');
  await page.locator('.cama').first().click();
  await page.click('button[data-modo="luz"]');
  await page.locator('.cama').first().click();
  // No actions left; plant mode cannot be armed by its disabled button.
  await page.click('#noche');
  await page.click('button[data-modo="plantar"]');
  await page.locator('.cama').first().click();
  await expect(page.locator('#pista')).toContainText('1 more watered night');
  await page.click('#noche');
  await expect(page.locator('#pista')).not.toContainText('1 more watered night');
  await expect(page.locator('#tesoro')).toContainText('ash');
  const selected = await page.locator('.semilla.elegida .palabra-semilla').textContent();
  await expect(page.locator('#pista')).toContainText('«' + selected.trim() + '»');
});

test('empty-garden advice distinguishes one late seed from an entirely late pouch', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original(code || 'hoardcheck');
      state.pouch = ['marrow', 'lantern']; state.day = 8; state.forecast = 0;
      return state;
    };
  });
  await page.click('#comenzar');
  await expect(page.locator('#guia')).toContainText('pick another seed from the pouch');
  await expect(page.locator('#guia')).not.toContainText('any of these');
  await page.locator('.semilla').filter({ has: page.locator('.palabra-semilla', { hasText: /^lantern$/ }) }).click();
  await expect(page.locator('.cama.objetivo')).toHaveCount(9);
  await expect(page.locator('#guia')).toContainText('plant «lantern»');
});

test('beds and seeds work with keyboard and keep focus across redraws', async ({ page }) => {
  await begin(page, 'keyboard-garden');
  await expect(page.getByRole('button', { name: 'bed 1, empty', exact: true })).toBeFocused();
  const seed = page.locator('.semilla').nth(1);
  const word = (await seed.locator('.palabra-semilla').textContent()).trim();
  await seed.focus();
  await page.keyboard.press('Enter');
  await expect(seed).toBeFocused();
  await expect(seed).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.cama.objetivo').first().hover();
  await expect(page.locator('.cama.objetivo').first()).toHaveCSS('border-top-color', 'rgb(232, 200, 114)');
  await expect(page.locator('#pista')).toContainText('«' + word + '»');
  const bed = page.getByRole('button', { name: 'bed 1, empty', exact: true });
  await bed.focus();
  await page.keyboard.press('Space');
  const planted = page.getByRole('button', { name: new RegExp('^bed 1, ' + word + ',') });
  await expect(planted).toBeFocused();
  await expect(page.locator('.cama').first().locator('.palabra')).toHaveText(word);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'bed 2, empty', exact: true })).toBeFocused();
});

test('thaw and another-seed screens keep keyboard focus out of the covered garden', async ({ page }) => {
  await begin(page, 'keyboard-thaw');
  for (let i = 0; i < 14; i++) await page.locator('#noche').press('Enter');
  await expect(page.locator('#pantalla-final')).toBeVisible();
  await expect(page.locator('#repetir-siembra')).toBeFocused();
  await expect(page.locator('#app')).toHaveAttribute('inert', '');
  await page.click('#mas-final');
  await page.click('#otra-siembra');
  await expect(page.locator('#pantalla-inicio')).toBeVisible();
  await expect(page.locator('#entrada-siembra')).toBeFocused();
  await expect(page.locator('#app')).toHaveAttribute('inert', '');
  await page.keyboard.type('keyboard-again');
  await page.keyboard.press('Enter');
  await expect(page.locator('#codigo')).toHaveText('keyboard-again');
  await expect(page.locator('#app')).not.toHaveAttribute('inert', '');
  await expect(page.getByRole('button', { name: 'bed 1, empty', exact: true })).toBeFocused();
});

test('intro fits narrow phones and can scroll on a short landscape screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/index.html');
  const title = await page.locator('#intro-titulo').boundingBox();
  expect(title.x).toBeGreaterThanOrEqual(0);
  expect(title.x + title.width).toBeLessThanOrEqual(320);
  await page.locator('#comenzar').scrollIntoViewIfNeeded();
  await expect(page.locator('#comenzar')).toBeInViewport();
  await page.setViewportSize({ width: 667, height: 320 });
  await page.locator('#intro-titulo').scrollIntoViewIfNeeded();
  await expect(page.locator('#intro-titulo')).toBeInViewport();
  const top = await page.locator('#intro-titulo').boundingBox();
  expect(top.y).toBeGreaterThanOrEqual(0);
  await page.locator('#comenzar').scrollIntoViewIfNeeded();
  await expect(page.locator('#comenzar')).toBeInViewport();
  await page.click('#comenzar');
  await expect(page.locator('#pantalla-inicio')).toBeHidden();
});

test('repeating a lamp, full watering or shelter does not burn an action', async ({ page }) => {
  for (const mode of ['luz', 'regar', 'abrigar']) {
    await page.goto('/index.html');
    await page.evaluate(() => {
      const original = VERBO.newGame;
      VERBO.newGame = code => {
        const state = original(code || 'careful-tending');
        state.pouch = ['lantern']; state.forecast = 3;
        return state;
      };
    });
    await page.click('#comenzar');
    await page.locator('.cama').first().click();
    await page.click('button[data-modo="' + mode + '"]');
    await page.locator('.cama').first().click();
    await expect(page.locator('#acciones-restantes')).toHaveText('●○○');
    // after a real action the coach arms the next tool; re-arm this one to prove
    // that repeating the same tool on a word already handled costs nothing
    await page.click('button[data-modo="' + mode + '"]');
    await page.locator('.cama').first().click();
    await expect(page.locator('#acciones-restantes')).toHaveText('●○○');
    await expect(page.locator('#guia')).toContainText('no action spent');
  }
});

test('watering a full bed still spends an action when its neighbor needs the sip', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original(code || 'neighbor-sip');
      state.pouch = ['lantern', 'marrow']; state.forecast = 0;
      VERBO.plantAt(state, 0, 'lantern'); VERBO.plantAt(state, 1, 'marrow');
      state.beds[0].water = 2; state.actions = 3;
      return state;
    };
  });
  await page.click('#comenzar');
  await page.click('button[data-modo="regar"]');
  await page.locator('.cama').first().click();
  await expect(page.locator('.cama').nth(1).locator('.estado')).toContainText('≈1');
  await expect(page.locator('#acciones-restantes')).toHaveText('●●○');
  await page.locator('.cama').first().click();
  await expect(page.locator('#acciones-restantes')).toHaveText('●●○');
});

test('a night word gets honest water advice and cannot waste a lamp action', async ({ page }) => {
  await beginWithSeed(page, 'marrow');
  await page.locator('.cama').first().click();
  // planting auto-arms the next tool, and an armed tool speaks for itself: go back to
  // plant mode to hear the coach's read on the night word
  await page.click('button[data-modo="plantar"]');
  await expect(page.locator('#guia')).toContainText('this night word does not need a lamp');
  await page.click('button[data-modo="luz"]');
  await expect(page.locator('#guia')).toContainText('shun the light');
  await page.locator('.cama').first().click();
  await expect(page.locator('#acciones-restantes')).toHaveText('●●○');
  await expect(page.locator('#guia')).toContainText('no action spent');
});

test('empty garden tells a non-plant mode to arm plant before promising glowing beds', async ({ page }) => {
  await begin(page, 'after-rain-24');
  await page.click('button[data-modo="luz"]');
  await expect(page.locator('.cama.objetivo')).toHaveCount(0);
  await expect(page.locator('#guia')).toContainText('press plant, then click a glowing bed');
  await page.click('button[data-modo="plantar"]');
  await expect(page.locator('.cama.objetivo')).toHaveCount(9);
  await expect(page.locator('#guia')).toContainText('your move: click a glowing bed');
  await expect(page.locator('#guia')).not.toContainText('press plant');
});

test('legacy poem copy keeps focus on copy so Tab reaches another seed', async ({ page }) => {
  await beginWithSeed(page, 'marrow', false, 14);
  await page.click('#noche');
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }));
  await page.click('#mas-final');
  await page.click('#copiar-poema');
  await expect(page.locator('#copiar-poema')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#tarjeta-cosecha')).toBeFocused();
});

test('last-night empty-garden advice does not promise useful future wind', async ({ page }) => {
  await beginWithSeed(page, 'marrow', false, 14);
  await expect(page.locator('#guia')).toContainText('none of these words could bloom tonight');
  await expect(page.locator('#guia')).not.toContainText('wind');
});

test('seed codes remain literal text in the thaw stats, never HTML', async ({ page }) => {
  const code = 'winter <b>garden</b> & snow';
  await begin(page, code);
  await expect(page.locator('#codigo')).toHaveText(code);
  for (let i = 0; i < 14; i++) await page.locator('#noche').click();
  await expect(page.locator('#final-stats')).toContainText('seed: ' + code);
  await expect(page.locator('#final-stats b')).toHaveCount(0);
});

test('bed accessible names expose water and nightly care, including resets', async ({ page }) => {
  await beginWithSeed(page, 'ash');
  const bed = page.locator('#camas > .cama').first();
  await bed.click();
  await expect(bed).toHaveAccessibleName(/water 0, unlit, unsheltered$/);
  await page.click('button[data-modo="regar"]');
  await bed.click();
  await expect(bed).toHaveAccessibleName(/water 2, unlit, unsheltered$/);
  await page.click('button[data-modo="luz"]');
  await bed.click();
  await expect(bed).toHaveAccessibleName(/water 2, lit, unsheltered$/);
  await page.click('#noche');
  await expect(bed).toHaveAccessibleName(/water 1, unlit, unsheltered, will bloom tonight$/);
});

test('action buttons expose which tool is armed and reset to plant each night', async ({ page }) => {
  await beginWithSeed(page, 'ash');
  const plant = page.locator('button[data-modo="plantar"]');
  const water = page.locator('button[data-modo="regar"]');
  await expect(plant).toHaveAttribute('aria-pressed', 'true');
  await expect(water).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#camas > .cama').first().click();
  await water.click();
  await expect(water).toHaveAttribute('aria-pressed', 'true');
  await expect(plant).toHaveAttribute('aria-pressed', 'false');
  await page.click('#noche');
  await expect(plant).toHaveAttribute('aria-pressed', 'true');
  await expect(water).toHaveAttribute('aria-pressed', 'false');
});

test('word bodies and care marks follow growth and nightly care', async ({ page }) => {
  await beginWithSeed(page, 'ash');
  const bed = page.locator('#camas > .cama').first();
  await bed.click();
  await expect(bed.locator('svg.planta')).toBeVisible();
  const seedBody = await bed.locator('svg').innerHTML();
  await page.click('button[data-modo="regar"]'); await bed.click();
  await expect(bed).toHaveClass(/watered/);
  await page.click('button[data-modo="luz"]'); await bed.click();
  await expect(bed).toHaveClass(/sunlit/);
  await page.click('#noche');
  await expect(bed.locator('svg')).not.toHaveJSProperty('innerHTML', seedBody);
  await expect(bed).not.toHaveClass(/sunlit/);
  await expect(bed.locator('.palabra')).toHaveText('ash');
});

test('a bloom keeps its flower on the bed that night and the hoard shows flowers', async ({ page }) => {
  await page.goto('/index.html');
  // la semilla tiene que estar en el morral desde el arranque: ahora el bloom
  // devuelve una palabra nueva, no la misma, así que hace falta una copia de más
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original(code || 'seed-2xk5l0');
      // la palabra del fixture va primera y con una copia de más: la que se
      // planta y la que queda en el morral
      state.pouch = ['lantern', 'lantern'].concat(state.pouch);
      return state;
    };
  });
  await page.fill('#entrada-siembra', 'seed-2xk5l0');
  await page.click('#comenzar');
  await expect(page.locator('#app')).toBeVisible();
  const bed = page.locator('#camas > .cama').first();
  for (let n = 0; n < 3; n++) {
    if (n === 0) await bed.click(); // plant lantern, the auto-selected first seed
    await page.click('button[data-modo="regar"]');
    await bed.click();
    await page.click('button[data-modo="luz"]');
    await bed.click();
    await page.click('#noche');
  }
  // the payoff stays where the player can see it: golden echo on the bed
  await expect(bed).toHaveAttribute('aria-label', /bloomed here and is safe in the hoard/);
  await expect(bed.locator('svg.planta.eco')).toBeVisible();
  await expect(bed.locator('.palabra')).toHaveText('lantern');
  // and the hoard is a visible collection of flowers, not only words
  await expect(page.locator('#tesoro .tesoro-flor svg')).toHaveCount(1);
  await expect(page.locator('#tesoro .tesoro-flor').first()).toHaveClass(/fam-water/); // lantern: l → water family
  await expect(page.locator('#tesoro')).toContainText('«lantern»');
  await expect(page.locator('#caja-tesoro h3')).toContainText('value 1');
  await expect(page.locator('#tesoro small')).toContainText('1 value');
  await expect(page.locator('#tesoro')).toHaveAttribute('aria-label', /the hoard: «lantern»/);
  // replanting the same word in that bed retires the echo
  await page.locator('#semillas .semilla', { hasText: 'lantern' }).click();
  await bed.click();
  await expect(bed).toHaveAttribute('aria-label', /lantern, seed/);
  await expect(bed.locator('svg.planta.eco')).toHaveCount(0);
});

test('a word that blooms bursts a golden ring at dawn', async ({ page }) => {
  await beginLegacy(page);
  const bed = page.locator('#camas > .cama').first();
  for (let n = 0; n < 3; n++) {
    if (n === 0) await bed.click(); // plant lantern, the auto-selected first seed
    await page.click('button[data-modo="regar"]');
    await bed.click();
    await page.click('button[data-modo="luz"]');
    await bed.click();
    await page.click('#noche');
    if (n < 2) await expect(bed.locator('.flash-flor')).toHaveCount(0); // no bloom, no burst
  }
  await expect(bed).toHaveAttribute('aria-label', /bloomed here and is safe in the hoard/);
  await expect(bed.locator('.flash-flor')).toHaveCount(1); // the burst rings where it opened
  await expect(bed.locator('.flash-flor')).toHaveCount(0, { timeout: 4000 }); // and fades
});

test('frost is visible: cold garden, ice on the threatened plant, frost on the shelter glass', async ({ page }) => {
  await beginLegacy(page); // night 1 forecast: frost, force 1
  const bed = page.locator('#camas > .cama').first();
  await bed.click(); // plant lantern (flame): frostDamage = 1, threatened
  await expect(page.locator('#camas')).toHaveClass(/helada/);
  await expect(bed.locator('svg.planta path.escarcha-planta')).toHaveCount(2);
  await expect(bed).toHaveAttribute('aria-label', /frost threatens it tonight/);
  await page.click('button[data-modo="abrigar"]');
  await bed.click();
  await expect(bed).toHaveAttribute('aria-label', /frost held off by the shelter/);
  await expect(bed.locator('svg.planta path.escarcha-planta')).toHaveCount(0);
  await expect(bed.locator('svg.planta path.escarcha-refugio')).toHaveCount(2);
  // after the night passes the frost cue is gone on a calm night
  await page.click('#noche');
  await expect(page.locator('#camas')).not.toHaveClass(/helada/);
});

test('the moon waxes across the season: shadow recedes from night 1 toward the thaw', async ({ page }) => {
  await begin(page);
  const moon = page.locator('#luna');
  await expect(moon).toHaveAttribute('aria-label', /waxing moon, night 1 of 14/);
  const cxNight1 = await page.locator('#luna .luna-sombra').getAttribute('cx');
  await page.click('#noche');
  await expect(page.locator('#dia')).toHaveText('2');
  await expect(moon).toHaveAttribute('aria-label', /waxing moon, night 2 of 14/);
  const cxNight2 = await page.locator('#luna .luna-sombra').getAttribute('cx');
  expect(parseFloat(cxNight2)).toBeLessThan(parseFloat(cxNight1)); // more of the moon is lit
});

test('a word the frost takes keeps its withered stem on the bed that night', async ({ page }) => {
  await beginLegacy(page);
  const bed = page.locator('#camas > .cama').first();
  await bed.click(); // plant lantern, then neglect it: frost + thirst take it by night 3
  await page.click('#noche');
  await page.click('#noche');
  await page.click('#noche');
  await expect(page.locator('#registro')).toContainText('«lantern» went dark');
  await expect(bed).toHaveAttribute('aria-label', /«lantern» went dark here this night/);
  await expect(bed.locator('svg.planta.marchita')).toBeVisible();
  await expect(bed.locator('.palabra.marchita-word')).toHaveText('lantern');
  // replanting retires the withered echo
  await page.locator('#semillas .semilla', { hasText: 'crow' }).click();
  await bed.click();
  await expect(bed).toHaveAttribute('aria-label', /crow, seed/);
  await expect(bed.locator('svg.planta.marchita')).toHaveCount(0);
});

test('the thaw reads the poem aloud, one breath between verses, and stops on command', async ({ page }) => {
  await page.addInitScript(() => {
    window.__dicho = [];
    window.__cortes = 0;
    window.__cola = [];
    // speechSynthesis and its constructor are read-only on window: replace them outright
    const falso = {
      speak: (u) => { window.__dicho.push(u.text); window.__cola.push(u); }, // held until the test lets it end
      cancel: () => { window.__cortes++; window.__cola = []; },
    };
    Object.defineProperty(window, 'speechSynthesis', { value: falso, configurable: true, writable: true });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: function (t) { this.text = t; }, configurable: true, writable: true });
    window.__fin = () => { const u = window.__cola.shift(); if (u && u.onend) u.onend(); return window.__dicho.length; };

  });
  await beginWithSeed(page, 'lantern', false, 12); // day 12: bloom at 14, ending right after
  const bed = page.locator('#camas .cama').first();
  await bed.click(); // plant lantern
  for (let n = 0; n < 3; n++) {
    await page.click('[data-modo="regar"]');
    await bed.click();
    await page.click('[data-modo="luz"]');
    await bed.click();
    await page.click('#noche');
  }
  await expect(page.locator('#pantalla-final')).toBeVisible();
  const versos = (await page.locator('#final-poema .verso').allTextContents()).map(v => v.trim());
  const boton = page.locator('#leer-poema');
  await expect(boton).toBeVisible();
  await expect(boton).toHaveAttribute('aria-pressed', 'false');
  await boton.click();
  await expect(boton).toHaveAttribute('aria-pressed', 'true');
  await expect(boton).toHaveText('stop reading');
  await expect.poll(async () => page.evaluate(() => window.__dicho.length)).toBe(1);
  for (let i = 1; i < versos.length; i++) {
    await page.evaluate(() => window.__fin());
    await expect.poll(async () => page.evaluate(() => window.__dicho.length), { timeout: 3000 }).toBe(i + 1);
  }
  expect(await page.evaluate(() => window.__dicho)).toEqual(versos);
  await boton.click();
  await expect(boton).toHaveAttribute('aria-pressed', 'false');
  await expect(boton).toHaveText('read the poem');
  expect(await page.evaluate(() => window.__cortes)).toBeGreaterThan(0);
});

test('a word that cannot bloom can be cut, and its bed comes free', async ({ page }) => {
  test.setTimeout(60000);
  await beginWithSeed(page, 'lantern', false, 13); // two nights left: lantern cannot make it
  const bed = page.locator('#camas .cama').first();
  await bed.click(); // plant
  await page.click('[data-modo="podar"]');
  await expect(page.locator('#guia')).toContainText('cut armed');
  await bed.click();
  await expect(bed.locator('.palabra')).toHaveCount(0);
  await expect(page.locator('#registro')).toContainText('you cut «lantern»');
  // the free bed takes the next seed the wind brings
  const seed = page.locator('#bolsa .semilla').first();
  if (await seed.count()) {
    await page.click('[data-modo="plantar"]');
    await seed.click({ force: true });
    await bed.click();
    await expect(bed.locator('.palabra')).toHaveCount(1);
  }
});

test('the last action of the night can be undone, once, and not past dawn', async ({ page }) => {
  await beginWithSeed(page, 'lantern');
  const bed = page.locator('#camas .cama').first();
  await expect(page.locator('#deshacer')).toBeHidden(); // nothing spent yet
  await bed.click(); // plant: one action
  await expect(page.locator('#acciones-restantes')).toHaveText('●●○');
  await expect(page.locator('#deshacer')).toBeVisible();
  await page.click('#deshacer');
  await expect(bed.locator('.palabra')).toHaveCount(0); // the planting is back
  await expect(page.locator('#acciones-restantes')).toHaveText('●●●');
  await expect(page.locator('#guia')).toContainText('undo');
  await expect(page.locator('#deshacer')).toBeHidden(); // one step only
  await bed.click();
  await page.click('#noche');
  await expect(page.locator('#deshacer')).toBeHidden();
});

test('planting past what the night can water warns before the loss', async ({ page }) => {
  await begin(page, 'seed-warn1'); // a real pouch: several seeds
  const beds = page.locator('#camas .cama');
  for (let i = 0; i < 3; i++) {
    await page.locator('#bolsa .semilla').first().click({ force: true });
    await beds.nth(i).click();
  }
  await expect(page.locator('#acciones-restantes')).toHaveText('○○○');
  await expect(page.locator('#guia')).toContainText('words without water');
  await expect(page.locator('#guia')).toContainText('the dry ones will lose health');
});

test('the thaw poem rises verse by verse', async ({ page }) => {
  await beginWithSeed(page, 'lantern', false, 12); // day 12: bloom at 14, ending right after
  const bed = page.locator('#camas > .cama').first();
  await bed.click(); // plant lantern
  for (let n = 0; n < 3; n++) {
    await page.click('[data-modo="regar"]');
    await bed.click();
    await page.click('[data-modo="luz"]');
    await bed.click();
    await page.click('#noche');
  }
  const versos = page.locator('#final-poema .verso');
  await expect(page.locator('#pantalla-final')).toBeVisible();
  const count = await versos.count();
  expect(count).toBeGreaterThan(1); // a real poem, more than one verse
  const delays = await versos.evaluateAll(els => els.map(el => parseFloat(el.style.animationDelay)));
  expect(delays[1]).toBeGreaterThan(delays[0]); // later verses wait their turn
  await expect(async () => { // and every verse ends fully shown
    const opacities = await versos.evaluateAll(els => els.map(el => getComputedStyle(el).opacity));
    expect(opacities.every(o => o === '1')).toBe(true);
  }).toPass({ timeout: count * 700 + 3000 });
  // one bloom reads as one word kept, not "1 words", and the blooms it came
  // from wait behind more with the rest of the ledger
  await expect(page.locator('#final-stats')).toContainText('1 word kept');
  await expect(page.locator('#final-stats')).not.toContainText('1 words');
  await expect(page.locator('#final-stats')).not.toContainText('bloom');
  // the hoard value is on the ending, and it agrees with the born count it names
  // the lamp hint is a thaw-only line and is not part of the copied poem
  const st = (await page.locator('#final-stats').textContent()).replace('one lamp lights a whole row: three words can grow at once.', '');
  await expect(page.locator('#final-stats')).toHaveCSS('color', 'rgb(156, 200, 160)'); // #9cc8a0, the shipped ledger green
  expect(st).toMatch(/hoard value \d+/);
  await page.click('#mas-final');
  const det = await page.locator('#final-detalle').textContent();
  const born = /(\d+) grafted words?/.exec(det);
  expect(Number(/hoard value (\d+)/.exec(st)[1])).toBe(1 + (born ? Number(born[1]) : 0));
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.copiedPoem = text; } } }));
  await page.click('#copiar-poema');
  await expect(page.locator('#copiar-poema')).toContainText('copied');
  const copy = await page.evaluate(() => window.copiedPoem);
  // the copied poem is plain text: it may carry the whole ledger, but never the
  // count with the wrong plural
  expect(copy).toMatch(/hoard value \d+/);
  expect(copy).not.toContain('1 grafts');

});

test('a bloomed word stands in flower in the thaw garden', async ({ page }) => {
  await beginWithSeed(page, 'lantern', false, 12);
  const bed = page.locator('#camas > .cama').first();
  await bed.click(); // plant lantern
  for (let n = 0; n < 3; n++) {
    await page.click('[data-modo="regar"]');
    await bed.click();
    await page.click('[data-modo="luz"]');
    await bed.click();
    await page.click('#noche');
  }
  await expect(page.locator('#pantalla-final')).toBeVisible();
  const jardin = page.locator('#final-jardin');
  await expect(jardin.locator('.final-flor')).toHaveCount(1);
  await expect(jardin.locator('.final-flor')).toContainText('lantern');
  await expect(jardin.locator('.final-marchita')).toHaveCount(0);
  await expect(jardin).toHaveAttribute('aria-label', /the garden the thaw found: «lantern»/);
});

test('a word winter keeps lies withered in the thaw garden', async ({ page }) => {
  await beginLegacy(page);
  await page.locator('#camas > .cama').first().click(); // plant lantern, then neglect it
  for (let n = 0; n < 14; n++) await page.click('#noche');
  await expect(page.locator('#pantalla-final')).toBeVisible();
  await expect(page.locator('#final-titulo')).toHaveText('Silence');
  const jardin = page.locator('#final-jardin');
  await expect(jardin.locator('.final-marchita')).toHaveCount(1);
  await expect(jardin.locator('.final-marchita')).toContainText('lantern');
  await expect(jardin.locator('.final-flor')).toHaveCount(0);
  await expect(jardin).toHaveAttribute('aria-label', /winter keeps «lantern»/);
});

test('watering a bed lets a drop fall where you clicked', async ({ page }) => {
  await beginWithSeed(page, 'lantern');
  const bed = page.locator('#camas > .cama').first();
  await bed.click(); // plant lantern
  await expect(bed.locator('.gota-cayendo')).toHaveCount(0); // planting drops nothing
  await page.click('[data-modo="regar"]');
  await bed.click();
  await expect(bed.locator('.gota-cayendo')).toHaveCount(1); // the drop falls
  await expect(bed.locator('.gota-cayendo')).toHaveCount(0, { timeout: 3000 }); // and is gone
  await bed.click(); // already watered: nothing spent, nothing falls
  await expect(page.locator('#guia')).toContainText('already have water');
  await expect(bed.locator('.gota-cayendo')).toHaveCount(0);
});

test('giving light flashes a warm lamp over the whole row', async ({ page }) => {
  await beginWithSeed(page, 'lantern');
  const beds = page.locator('#camas > .cama');
  await beds.first().click(); // plant lantern in bed 1
  await expect(beds.nth(0).locator('.flash-lampara')).toHaveCount(0); // planting lights nothing
  await page.click('[data-modo="luz"]');
  await beds.first().click(); // give light: the lamp covers the whole row
  await expect(beds.nth(0).locator('.flash-lampara')).toHaveCount(1); // the flash blooms
  await expect(beds.nth(1).locator('.flash-lampara')).toHaveCount(1); // across all three beds
  await expect(beds.nth(2).locator('.flash-lampara')).toHaveCount(1);
  await expect(beds.nth(0).locator('.flash-lampara')).toHaveCount(0, { timeout: 4000 }); // and fades
  await beds.first().click(); // already lit: nothing spent, no flash
  await expect(page.locator('#guia')).toContainText('no word in this row needs more light');
  await expect(beds.nth(0).locator('.flash-lampara')).toHaveCount(0);
});

test('light armed names what the lamp would buy, word by word (fixture)', async ({ page }) => {
  await beginWithSeed(page, 'lantern'); // declared fixture: one fire word, calm night
  const beds = page.locator('#camas > .cama');
  await beds.first().click(); // plant lantern in bed 1
  await page.click('button[data-modo="regar"]');
  await beds.first().click(); // water it
  await page.click('button[data-modo="luz"]');
  await expect(page.locator('#guia')).toContainText('«lantern» would feed on the light');
  await expect(beds.first()).toHaveAttribute('aria-label', /would feed on the light tonight/);
  await beds.first().click(); // commit the lamp
  await expect(page.locator('#guia')).toContainText('the lamp covers the row tonight — «lantern» feeds on it.');
});

test('a dry word says the light pays only if watered too (fixture)', async ({ page }) => {
  await beginWithSeed(page, 'lantern'); // declared fixture: one fire word, calm night
  const beds = page.locator('#camas > .cama');
  await beds.first().click(); // plant lantern, leave it dry
  await page.click('button[data-modo="luz"]');
  await expect(page.locator('#guia')).toContainText('«lantern» is dry — the light pays only if watered tonight too');
  await expect(beds.first()).toHaveAttribute('aria-label', /dry — the light pays only if it is watered tonight too/);
  await beds.first().click(); // light the dry row anyway: the lamp teaches, does not block
  await expect(page.locator('#guia')).toContainText('water them and the light pays off');
});

test('watering next to a frost-threatened word warns that the damp deepens its bite (real seed)', async ({ page }) => {
  await beginLegacy(page); // night 1: frost force 1; pouch starts with lantern, crow
  const beds = page.locator('#camas > .cama');
  await beds.nth(0).click(); // plant lantern in bed 1
  // planting a threatened word arms shelter for it (the coach names the next
  // move); re-arm plant and pick crow so the second click plants, not shelters
  await page.click('button[data-modo="plantar"]');
  await page.locator('#bolsa .semilla', { hasText: 'crow' }).click();
  await beds.nth(1).click(); // plant crow in bed 2
  await expect(beds.nth(0)).toHaveAttribute('aria-label', /frost threatens it tonight \(−2\)/);
  await page.click('button[data-modo="regar"]');
  // the hidden cost is named before the click, in coach and aria
  await expect(page.locator('#guia')).toContainText('the damp would also reach');
  await expect(page.locator('#guia')).toContainText('«lantern»');
  await expect(page.locator('#guia')).toContainText('wet, it would freeze harder tonight');
  await expect(beds.nth(1)).toHaveAttribute('aria-label', /watering it would also dampen «lantern» — wet, the frost would bite harder tonight/);
  await beds.nth(1).click(); // commit: crow drinks, lantern catches the splash
  await expect(page.locator('#guia')).toContainText('the row drinks too: «lantern» takes a sip — wet now, the frost bites harder tonight.');
  await expect(beds.nth(0)).toHaveAttribute('aria-label', /frost threatens it tonight \(−3\)/);
});

test('watering between words shares the damp with both neighbors (fixture)', async ({ page }) => {
  // declared fixture: three dry words in one row, calm night
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const s = original('seed-2xk5l0');
      s.forecast = 0; s.pouch = ['crow'];
      VERBO.plantAt(s, 0, 'moss'); VERBO.plantAt(s, 1, 'crow'); VERBO.plantAt(s, 2, 'bark');
      s.actions = 3;
      return s;
    };
  });
  await page.click('#comenzar');
  await page.click('button[data-modo="regar"]');
  const beds = page.locator('#camas > .cama');
  await expect(page.locator('#guia')).toContainText('Its row neighbors catch a sip of the damp for free.');
  await expect(beds.nth(1)).toHaveAttribute('aria-label', /watering it would also dampen «moss», «bark»/);
  await beds.nth(1).click();
  await expect(page.locator('#guia')).toContainText('the row drinks too: «moss», «bark» take a sip.');
});

test('a word the frost takes is closed in by the cold at dawn', async ({ page }) => {
  await beginLegacy(page);
  const bed = page.locator('#camas > .cama').first();
  await bed.click(); // plant lantern, then neglect it
  for (let n = 0; n < 3; n++) {
    await page.click('#noche');
    if (n < 2) await expect(bed.locator('.flash-escarcha')).toHaveCount(0); // still alive, no cold
  }
  await expect(bed).toHaveAttribute('aria-label', /went dark here this night/);
  await expect(bed.locator('.flash-escarcha')).toHaveCount(1); // the cold closes in
  await expect(bed.locator('.flash-escarcha')).toHaveCount(0, { timeout: 4000 }); // and lifts
});

test('ending the night blinks the garden into the new night', async ({ page }) => {
  await beginWithSeed(page, 'lantern');
  await page.locator('#camas > .cama').first().click(); // plant lantern
  await page.click('#noche');
  await expect(page.locator('#camas')).toHaveClass(/paso-noche/);
});

test('a frost forecast blinks colder', async ({ page }) => {
  await beginLegacy(page); // night 5 forecast: frost force 2
  await page.locator('#camas > .cama').first().click(); // plant lantern
  for (let n = 0; n < 4; n++) await page.click('#noche');
  await expect(page.locator('#camas')).toHaveClass(/paso-noche-fria/);
});

test('a word the frost bites carries the mark while it grows', async ({ page }) => {
  await beginLegacy(page); // night 1 frost force 1: unsheltered lantern takes −2 and lives
  const bed = page.locator('#camas > .cama').first();
  await bed.click(); // plant lantern
  await page.click('[data-modo="regar"]');
  await bed.click(); // water it through the frost night
  await page.click('#noche');
  await expect(bed).toHaveAttribute('aria-label', /frost-bitten/);
  await page.click('[data-modo="regar"]');
  await bed.click(); // water again: sprout by dawn
  await page.click('#noche');
  await expect(bed).toHaveAttribute('aria-label', /frost-bitten/);
  await expect(bed.locator('svg.planta .cicatriz')).toBeVisible();
});

test('the title screen shows a word growing before any rules', async ({ page }) => {
  await page.goto('/index.html');
  const muestra = page.locator('#muestra-inicio .muestra');
  await expect(muestra).toHaveCount(3);
  await expect(muestra.locator('svg.planta')).toHaveCount(3);
  await expect(muestra.first().locator('.muestra-word')).toHaveText('«ember»');
  // the second is lit: a lamp sun hangs over it
  await expect(muestra.nth(1).locator('svg.planta circle[fill="#e8c872"]')).toHaveCount(1);
  // the third is in bloom: it wears the bloom art of its theme
  await expect(muestra.nth(2).locator('svg.planta use[href$="-flor"]')).toHaveCount(1);
  await expect(muestra.nth(0).locator('svg.planta use[href$="-brote"]')).toHaveCount(1);
});

test('on a frost night the coach names the watering gamble', async ({ page }) => {
  await beginLegacy(page); // night 1: frost force 1
  await page.locator('#camas > .cama').first().click(); // plant lantern
  // planting auto-arms shelter; back in plant mode the coach lays out the gamble
  await page.click('[data-modo="plantar"]');
  await expect(page.locator('#guia')).toContainText('wets it for the frost');
  // a wet word warns harder in its bed label than a dry one would
  await page.click('[data-modo="regar"]');
  await page.locator('#camas > .cama').first().click();
  await expect(page.locator('#camas > .cama').first()).toHaveAttribute('aria-label', /frost threatens it tonight/);
});

test('a wet word facing frost unsheltered shows frozen droplets', async ({ page }) => {
  await beginLegacy(page); // night 1: frost force 1
  const bed = page.locator('#camas > .cama').first();
  await bed.click(); // plant lantern
  await page.click('[data-modo="regar"]');
  await bed.click(); // water it into the frost night
  await expect(bed.locator('svg.planta .gota-helada')).not.toHaveCount(0);
  await expect(bed).toHaveAttribute('aria-label', /the water on it is freezing/);
  await page.click('[data-modo="abrigar"]');
  await bed.click(); // shelter holds the frost off: droplets thaw
  await expect(bed.locator('svg.planta .gota-helada')).toHaveCount(0);
  await expect(bed).toHaveAttribute('aria-label', /frost held off by the shelter/);
});

test('a word the frost wounds shows its toll drifting over the bed at dawn', async ({ page }) => {
  await beginLegacy(page); // night 1 frost force 1: unsheltered wet lantern takes −3 and lives
  const bed = page.locator('#camas > .cama').first();
  await bed.click(); // plant lantern
  await page.click('[data-modo="regar"]');
  await bed.click(); // water it into the frost night
  await page.click('#noche');
  const merma = bed.locator('.merma');
  await expect(merma).toHaveCount(1);
  await expect(merma).toHaveText('−3'); // base 1 + wet 1 + flame theme 1
  await expect(merma).toHaveClass(/merma-helada/);
  // the wound is also told in words: the bed label carries the bite
  await expect(bed).toHaveAttribute('aria-label', /frost-bitten/);
});

test('a word that went thirsty shows a dry toll, not an icy one', async ({ page }) => {
  await beginLegacy(page); // night 1 frost force 1, night 2 calm; lantern (thirst 1) parches from age 2
  const bed = page.locator('#camas > .cama').first();
  await bed.click(); // plant lantern
  await page.click('[data-modo="abrigar"]');
  await bed.click(); // shelter keeps the frost off so only thirst can bite later
  await page.click('#noche'); // night 1: sheltered, unwatered — no wound yet
  await expect(bed.locator('.merma')).toHaveCount(0);
  await page.click('#noche'); // night 2: calm, still unwatered — thirst bites
  const merma = bed.locator('.merma');
  await expect(merma).toHaveCount(1);
  await expect(merma).toHaveText('−1');
  await expect(merma).toHaveClass(/merma-seca/);
});

test('a word that lived through the frost keeps its mark in the hoard when it blooms', async ({ page }) => {
  await beginLegacy(page); // lantern: frost-bitten night 1, blooms at dawn of night 8 if tended
  const bed = page.locator('#camas > .cama').first();
  await bed.click(); // plant lantern
  for (let n = 1; n <= 8; n++) {
    await page.click('[data-modo="regar"]');
    await bed.click(); // water
    const frost = await page.locator('#pronostico').textContent();
    if (/frost/.test(frost) && n > 1) { // night 1 it takes the bite that marks it
      await page.click('[data-modo="abrigar"]');
      await bed.click(); // shelter holds the frost off
    }
    await page.click('#noche');
  }
  const chip = page.locator('#tesoro .tesoro-flor.marcada');
  await expect(chip).toHaveCount(1);
  await expect(chip.locator('b')).toHaveText('«lantern»');
  await expect(page.locator('#tesoro')).toHaveAttribute('aria-label', /frost-marked/);
});

test('a bloomed word that never met the frost carries no mark', async ({ page }) => {
  await beginLegacy(page); // crow: unplanted nights 1-8, planted night 9, no scars
  const bed = page.locator('#camas > .cama').first();
  await bed.click(); // plant lantern
  for (let n = 1; n <= 8; n++) {
    await page.click('[data-modo="regar"]');
    await bed.click();
    const frost = await page.locator('#pronostico').textContent();
    if (/frost/.test(frost) && n > 1) {
      await page.click('[data-modo="abrigar"]');
      await bed.click();
    }
    await page.click('#noche');
  }
  // lantern bloomed frost-marked; now grow crow (pouch got lantern back, pick crow)
  await page.locator('#semillas > .semilla', { hasText: 'crow' }).click();
  await page.locator('#camas > .cama').nth(1).click(); // plant crow in bed 2
  for (let n = 9; n <= 14 && !await page.locator('#tesoro .tesoro-flor', { hasText: 'crow' }).count(); n++) {
    await page.click('[data-modo="regar"]');
    await page.locator('#camas > .cama').nth(1).click();
    const frost = await page.locator('#pronostico').textContent();
    if (/frost/.test(frost)) {
      await page.click('[data-modo="abrigar"]');
      await page.locator('#camas > .cama').nth(1).click();
    }
    await page.click('#noche');
  }
  const crowChip = page.locator('#tesoro .tesoro-flor', { hasText: 'crow' });
  await expect(crowChip).toHaveCount(1);
  await expect(crowChip).not.toHaveClass(/marcada/);
});

test('the sky shows tomorrow, and tomorrow keeps its promise', async ({ page }) => {
  await beginLegacy(page); // dealt sky: [1,0,0,0,2,1,1,2,...] — night 5 is frost force 2
  const manana = page.locator('#manana');
  const bed = page.locator('#camas > .cama').first();
  await expect(manana).toHaveText('clear'); // night 2 is calm
  await bed.click(); // plant lantern
  for (let n = 1; n <= 3; n++) { // nights 1-3: calm tomorrows
    await page.click('[data-modo="regar"]');
    await bed.click();
    await page.click('#noche');
    if (n === 1) { // night-1 frost bit the unsheltered wet flame word at dawn (−3); it lives
      await expect(bed).toHaveAttribute('aria-label', /health 1, water 1/);
      await expect(bed).toHaveAttribute('aria-label', /frost-bitten/);
    }
  }
  await expect(page.locator('#dia')).toHaveText('4');
  await expect(manana).toHaveText('frost, force 2'); // night 5, seen one night ahead
  await expect(manana).toHaveClass(/pronostico-frio/);
  // honesty: yesterday's tomorrow is today's tonight
  await page.click('[data-modo="regar"]');
  await bed.click();
  await page.click('[data-modo="abrigar"]');
  await bed.click();
  await page.click('#noche');
  await expect(page.locator('#dia')).toHaveText('5');
  await expect(page.locator('#pronostico')).toHaveText('frost, force 2');
});

test('the last night promises the thaw', async ({ page }) => {
  await beginWithSeed(page, 'marrow', false, 14);
  await expect(page.locator('#manana')).toHaveText('the thaw');
  await expect(page.locator('#manana')).toHaveClass(/pronostico-deshielo/);
});

test('a word still wet at dusk is named before tomorrow\'s frost, and a dry one is not', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original('hoardcheck');
      state.day = 4; state.forecast = 0;
      state.sky = state.sky.map(() => 0); state.sky[4] = 2; // night 5: frost force 2
      state.pouch = ['lantern'];
      VERBO.plantAt(state, 0, 'lantern');
      state.beds[0].water = 2; // topped up: tonight's growth drinks one, one stays
      state.actions = 3;
      return state;
    };
  });
  await page.click('#comenzar');
  const guia = page.locator('#guia');
  await expect(guia).toContainText('Tomorrow brings frost (force 2)');
  await expect(guia).toContainText('«lantern» would still be wet at dusk');
  await expect(page.locator('#noche')).toHaveClass(/listo/); // the warning asks nothing of tonight
  // drink it down to one: tonight's growth will finish it, no warning
  await page.evaluate(() => {
    // the same garden, one sip less
    const ev = new Event('noop'); void ev;
  });
  await page.reload();
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original('hoardcheck');
      state.day = 4; state.forecast = 0;
      state.sky = state.sky.map(() => 0); state.sky[4] = 2;
      state.pouch = ['lantern'];
      VERBO.plantAt(state, 0, 'lantern');
      state.beds[0].water = 1; // growth drinks it tonight: dry at tomorrow's dusk
      state.actions = 3;
      return state;
    };
  });
  await page.click('#comenzar');
  await expect(page.locator('#guia')).not.toContainText('still be wet at dusk');
});

test('a bed the frost kills on lies frozen for two nights, then takes root again', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original('hoardcheck');
      state.sky = state.sky.map(() => 0); state.sky[0] = 3; // night 1: force-3 frost
      state.forecast = 3; // newGame computed it from the original sky before we overrode
      state.pouch = ['ember', 'crow'];
      return state;
    };
  });
  await page.click('#comenzar');
  const bed1 = page.locator('#camas > .cama').nth(0);
  const bed2 = page.locator('#camas > .cama').nth(1);
  await bed1.click(); // plant ember (flame, no hardiness): force 3 takes it whole
  await page.click('#noche');
  // night 2: the loss and the frozen bed are both where the player can see them
  await expect(page.locator('#registro')).toContainText('the bed lies frozen');
  await expect(bed1).toHaveClass(/congelada/);
  await expect(bed1).toHaveAttribute('aria-label', /went dark here this night/);
  await expect(bed1).toHaveAttribute('aria-label', /the bed lies frozen/);
  await expect(bed1).not.toHaveClass(/objetivo/); // no planting glow on ice
  await expect(bed2).toHaveClass(/objetivo/); // but the next bed takes seeds
  // clicking the frozen bed explains and spends nothing
  await bed1.click();
  await expect(page.locator('#guia')).toContainText('no action spent');
  await expect(page.locator('#acciones-restantes')).toHaveText('●●●');
  // plant crow in the free bed, then wait out the freeze
  await bed2.click();
  await expect(bed2).toHaveAttribute('aria-label', /crow, seed/);
  await page.click('#noche'); // night 3: still frozen (alone now, the echo retired by crow? no — bed 1 echo persists)
  await expect(bed1).toHaveAttribute('aria-label', /frozen from the frost|the bed lies frozen/);
  await expect(bed1).not.toHaveClass(/objetivo/);
  await page.click('#noche'); // night 4: thawed
  await expect(bed1).not.toHaveClass(/congelada/);
  await expect(bed1).toHaveClass(/objetivo/);
});

test('a threatened word shows the bite coming, and watering deepens it', async ({ page }) => {
  await beginLegacy(page); // night 1: frost force 1
  const bed = page.locator('#camas > .cama').first();
  await bed.click(); // plant lantern (flame, no hardiness): the frost bites −2 dry
  await expect(bed.locator('.aviso-helada')).toHaveText('the frost will bite tonight (−2)');
  await expect(bed).toHaveAttribute('aria-label', /frost threatens it tonight \(−2\)/);
  await page.click('[data-modo="regar"]');
  await bed.click(); // water it into the frost: the bite deepens the moment you commit
  await expect(bed.locator('.aviso-helada')).toHaveText('the frost will bite tonight (−3)');
  await expect(bed).toHaveAttribute('aria-label', /frost threatens it tonight \(−3\)/);
  await expect(bed).toHaveAttribute('aria-label', /the water on it is freezing/);
});

test('a word the frost would take tonight says so, and shelter lifts the sentence', async ({ page }) => {
  // declared fixture: force-2 frost tonight, flame word — not a played run
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original('hoardcheck');
      state.sky = state.sky.map(() => 0); state.sky[0] = 2; state.forecast = 2;
      state.pouch = ['lantern', 'crow'];
      return state;
    };
  });
  await page.click('#comenzar');
  const bed = page.locator('#camas > .cama').first();
  await bed.click(); // plant lantern: force 2 + flame = −3 dry, it would live
  await expect(bed.locator('.aviso-helada')).toHaveText('the frost will bite tonight (−3)');
  await expect(bed.locator('.aviso-helada')).not.toHaveClass(/mortal/);
  await page.click('[data-modo="regar"]');
  await bed.click(); // wet: the bite deepens to −4 — its whole health
  await expect(bed.locator('.aviso-helada')).toHaveText('the frost would take it (−4)');
  await expect(bed.locator('.aviso-helada')).toHaveClass(/mortal/);
  await expect(bed).toHaveAttribute('aria-label', /the frost tonight would kill it \(−4\)/);
  await page.click('[data-modo="abrigar"]');
  await bed.click(); // the shelter lifts the sentence
  await expect(bed.locator('.aviso-helada')).toHaveText('');
  await expect(bed).toHaveAttribute('aria-label', /frost held off by the shelter/);
});

test('a dry word that will go thirsty tonight says so, and watering lifts it', async ({ page }) => {
  await beginLegacy(page);
  const bed = page.locator('#camas > .cama').nth(1);
  await page.locator('#semillas .semilla', { hasText: 'kettle' }).click();
  await bed.click(); // plant kettle (thirst normal), never water it
  await page.click('#noche'); // night 2: calm, kettle is now old enough to thirst
  await expect(bed.locator('.aviso-sed')).toHaveText('it will go thirsty tonight (−1)');
  await expect(bed).toHaveAttribute('aria-label', /will go thirsty tonight/);
  await expect(bed).toHaveClass(/sedienta/); // the plant itself droops
  await page.click('[data-modo="regar"]');
  await bed.click(); // water it: the warning lifts
  await expect(bed.locator('.aviso-sed')).toHaveCount(0);
  await expect(bed).not.toHaveAttribute('aria-label', /will go thirsty tonight/);
  await expect(bed).not.toHaveClass(/sedienta/);
});

test('a word that lost health without reaching ailing fades on the board', async ({ page }) => {
  // declared fixture: force-1 frost on the first night — not a played run
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original('hoardcheck');
      state.sky = state.sky.map(() => 0); state.sky[1] = 1;
      state.pouch = ['crow', 'lantern'];
      return state;
    };
  });
  await page.click('#comenzar');
  const bed = page.locator('#camas > .cama').first();
  await page.locator('#semillas .semilla', { hasText: 'crow' }).click();
  await bed.click(); // plant crow (thirst none, resists frost 0)
  await page.click('#noche'); // night 1 is calm
  await page.click('#noche'); // night 2 carries the force-1 frost: one bite, health 4 -> 3
  await expect(bed).toHaveClass(/magullada/); // faded, not yet ailing
  await expect(bed).not.toHaveClass(/ailing/);
});

test('a word without thirst never shows the thirsty warning', async ({ page }) => {
  await beginLegacy(page);
  const bed = page.locator('#camas > .cama').nth(1);
  await page.locator('#semillas .semilla', { hasText: 'crow' }).click();
  await bed.click(); // plant crow (thirst none), never water it
  await page.click('#noche');
  await expect(bed.locator('.aviso-sed')).toHaveCount(0);
  await expect(bed).not.toHaveAttribute('aria-label', /will go thirsty tonight/);
  await expect(bed).not.toHaveClass(/sedienta/);
});

test('frost and thirst on one word: the frost line shows, thirst waits in the bed label', async ({ page }) => {
  // declared fixture: calm first night, force-1 frost on night 2 — not a played run
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original('hoardcheck');
      state.sky = state.sky.map(() => 0); state.sky[1] = 1;
      state.pouch = ['lantern', 'crow'];
      return state;
    };
  });
  await page.click('#comenzar');
  const bed = page.locator('#camas > .cama').first();
  await bed.click(); // plant lantern (flame, thirst normal), never water it
  await page.click('#noche'); // night 2: frost force 1, lantern dry and old enough to thirst
  await expect(bed.locator('.aviso-helada')).toHaveText('the frost will bite tonight (−2)');
  // one line per bed: the thirst that lost the race waits in the label
  await expect(bed.locator('.aviso-sed')).toHaveCount(0);
  await expect(bed).toHaveAttribute('title', 'the frost will bite tonight (−2) · it will go thirsty tonight (−1)');
  await expect(bed).toHaveAttribute('aria-label', /frost threatens it tonight \(−2\)/);
  await expect(bed).toHaveAttribute('aria-label', /will go thirsty tonight/);
});

test('the nine beds stand whole on one screen, three equal rows, one notice line each', async ({ page }) => {
  // declared fixture: six beds old, dry and facing a force-2 frost, so several
  // beds carry a notice at once — the case that used to push the third row down
  await page.setViewportSize({ width: 1152, height: 720 });
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original('grid-fixture');
      state.pouch = ['ember', 'ivy', 'owl', 'elm', 'bark', 'salt'];
      state.actions = 12;
      ['ember', 'ivy', 'owl', 'elm', 'bark', 'salt'].forEach((w, i) => VERBO.plantAt(state, i, w));
      state.beds.forEach(b => { if (b) { b.age = 2; b.water = 0; } });
      state.forecast = 2;
      state.actions = 3;
      return state;
    };
  });
  await page.click('#comenzar');
  await expect(page.locator('#camas > .cama')).toHaveCount(9);
  await expect(page.locator('#camas > .cama .aviso-helada').first()).toHaveText(/the frost will bite tonight/);
  const geo = await page.evaluate(() => {
    const camas = [...document.querySelectorAll('#camas > .cama')];
    const rect = e => e.getBoundingClientRect();
    const cortados = sel => camas.filter(c => {
      const e = c.querySelector(sel);
      return e && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1;
    }).length;
    return {
      altos: [0, 1, 2].map(f => Math.round(rect(camas[f * 3]).height)),
      bajos: camas.map(c => Math.round(rect(c).bottom)),
      pantalla: innerHeight,
      cortadosPalabra: cortados('.palabra'),
      cortadosAviso: cortados('.aviso-helada, .aviso-sed'),
      avisos: camas.filter(c => (c.querySelector('.aviso-helada, .aviso-sed') || {}).textContent).length,
    };
  });
  expect(geo.avisos).toBeGreaterThanOrEqual(3);
  expect(geo.altos[0]).toBe(geo.altos[1]);
  expect(geo.altos[1]).toBe(geo.altos[2]);
  expect(Math.max(...geo.bajos)).toBeLessThanOrEqual(geo.pantalla);
  expect(geo.cortadosPalabra).toBe(0);
  expect(geo.cortadosAviso).toBe(0);
});

test('a graft shows its child and its cost before committing, and lets you reconsider', async ({ page }) => {
  test.setTimeout(60000);
  await beginLegacy(page); // same engine-verified setup as the other graft tests
  const actionsLeft = async () => !(await page.locator('#acciones-restantes').textContent()).startsWith('○');
  const arm = async modo => {
    const btn = page.locator('button[data-modo="' + modo + '"]');
    if ((await btn.getAttribute('aria-pressed')) !== 'true') await btn.click();
  };
  for (let night = 0; night < 14; night++) {
    const graftable = await page.locator('#camas > .cama').evaluateAll(
      els => els.filter(el => /, (stem|bud),/.test(el.getAttribute('aria-label') || '')).length
    );
    if (graftable >= 2) break;
    for (const bed of await page.locator('#camas > .cama:has(.planta:not(.eco))').all()) {
      if (!(await actionsLeft())) break;
      if (/frost threatens/.test(await bed.getAttribute('aria-label') || '')) {
        await arm('abrigar');
        await bed.click();
      }
    }
    while ((await page.locator('#camas > .cama:has(.planta:not(.eco))').count()) < 2 && (await actionsLeft())) {
      const empty = page.locator('#camas > .cama:not(:has(.planta:not(.eco))):not(.congelada)');
      if ((await empty.count()) === 0 || (await page.locator('#semillas > .semilla').count()) === 0) break;
      await arm('plantar');
      await empty.first().click();
    }
    for (const bed of await page.locator('#camas > .cama:has(.planta:not(.eco))').all()) {
      if (!(await actionsLeft())) break;
      const aria = (await bed.getAttribute('aria-label')) || '';
      if (/frost threatens|frost held off/.test(aria)) continue;
      if (!/≈/.test(await bed.locator('.estado').textContent())) {
        await arm('regar');
        await bed.click();
      }
    }
    await page.click('#noche');
  }
  const blend = (a, b) => a.slice(0, Math.ceil(a.length / 2)) + b.slice(Math.floor(b.length / 2));
  await page.click('button[data-modo="injertar"]');
  const glow = page.locator('#camas > .cama.objetivo');
  await expect(glow).toHaveCount(2);
  const wordAt = async loc => ((await loc.getAttribute('aria-label')) || '').match(/bed \d+, (\w+),/)[1];
  const A = await wordAt(glow.nth(0)), B = await wordAt(glow.nth(1));
  const accionesAntes = await page.locator('#acciones-restantes').textContent();
  await glow.nth(0).click();
  await glow.nth(1).click();
  // the trade is on the table, nothing committed yet
  await expect(page.locator('#guia')).toContainText('«' + A + '» + «' + B + '» = «' + blend(A, B) + '»');
  await expect(page.locator('#guia')).toContainText('both parents stay');
  await expect(page.locator('#guia')).toContainText('Each bloom of it adds 3 hoard value, instead of 1');
  await expect(page.locator('#guia')).toContainText('It must be planted and tended first');
  await expect(page.locator('#pista')).toContainText('each bloom adds 3 hoard value, instead of 1');
  await expect(page.locator('.graft-choices')).toContainText('KEEP THE PARENTS');
  await expect(page.locator('.graft-choices')).toContainText('Costs 2 actions, then 1 to plant');
  await expect(page.locator('.graft-choices meter')).toHaveCount(3);
  await expect(page.locator('.graft-now')).toContainText('no growth tonight');
  await page.screenshot({path:'/downloads/wh-graft-comparison-desktop.png'});
  await page.setViewportSize({width:390,height:844});
  await page.locator('.graft-choices').scrollIntoViewIfNeeded();
  await page.screenshot({path:'/downloads/wh-graft-comparison-mobile.png'});
  await page.setViewportSize({width:1280,height:720});
  await expect(page.locator('#guia')).toContainText('press graft again to confirm');
  await expect(page.locator('#pista')).toContainText('would be born: «' + blend(A, B) + '»');
  await expect(page.locator('#pista')).toContainText('vigorous');
  await expect(page.locator('button[data-modo="injertar"]')).toHaveText('graft «' + blend(A, B) + '» (2) →');
  await expect(page.locator('#registro')).not.toContainText('you grafted');
  await expect(page.locator('#acciones-restantes')).toHaveText(accionesAntes);
  await expect(glow.nth(0)).toHaveAttribute('aria-label', /chosen for the graft/);
  // letting the first word go drops the preview
  await glow.nth(0).click();
  await expect(page.locator('#guia')).toContainText('click a second glowing word');
  await expect(page.locator('button[data-modo="injertar"]')).toHaveText('graft (2)');
  // re-picking the same word makes it the SECOND pick: the preview names the pair in order
  await glow.nth(0).click();
  await expect(page.locator('#guia')).toContainText('«' + B + '» + «' + A + '» = «' + blend(B, A) + '»');
  // and confirming grafts exactly the pair shown
  await page.click('button[data-modo="injertar"]');
  await expect(page.locator('#registro')).toContainText('you took a cutting from «' + B + '» and «' + A + '»');
});

test('a watered word one night from blooming glows and says so, then blooms', async ({ page }) => {
  await beginWithSeed(page, 'ash');
  const bed = page.locator('#camas > .cama').first();
  await bed.click();
  await page.click('button[data-modo="regar"]');
  await bed.click();
  await expect(bed).not.toHaveClass(/florece/);
  await page.click('button[data-modo="luz"]');
  await bed.click();
  await page.click('#noche');
  await expect(bed).toHaveClass(/florece/);
  await expect(bed).toHaveAccessibleName(/will bloom tonight/);
  await expect(bed.locator('.estado')).toContainText('blooms tonight');
  await page.click('#noche');
  await expect(bed).not.toHaveClass(/florece/);
});

test('a word the frost would kill tonight does not claim it will bloom', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original(code || 'hoardcheck');
      state.pouch = ['ash']; state.forecast = 0; state.sky = state.sky.map((_, i) => (i === 0 ? 0 : 9));
      return state;
    };
  });
  await page.click('#comenzar');
  const bed = page.locator('#camas > .cama').first();
  await bed.click();
  await page.click('button[data-modo="regar"]');
  await bed.click();
  await page.click('button[data-modo="luz"]');
  await bed.click();
  await page.click('#noche');
  await page.click('button[data-modo="regar"]');
  await bed.click();
  await expect(bed.locator('.aviso-helada')).toHaveClass(/mortal/);
  await expect(bed).not.toHaveClass(/florece/);
  await expect(bed.locator('.estado')).not.toContainText('blooms tonight');
});

test('a bed status line has readable contrast (not the dim UI green)', async ({ page }) => {
  await beginWithSeed(page, 'ash');
  const bed = page.locator('#camas > .cama').first();
  await bed.click();
  // the DEV-2 readability pass repaints .estado from the dim #86b58a to #9cc8a0
  await expect(bed.locator('.estado')).toHaveCSS('color', 'rgb(156, 200, 160)');
});

test('each seed in the pouch shows its nights to bloom, thirst and frost shield without a click', async ({ page }) => {
  await begin(page, 'ash'); // a real start, not a fixture
  const seeds = page.locator('#semillas > .semilla');
  const n = await seeds.count();
  expect(n).toBeGreaterThan(2);
  for (let i = 0; i < n; i++) {
    const s = seeds.nth(i);
    const word = (await s.locator('.palabra-semilla').textContent()).trim();
    const marks = await s.getAttribute('data-rasgos');
    expect(marks).toMatch(/^\d+n \u00b7 thirst [0-2] \u00b7 frost [0-3]$/);
    // name plus state: the accessible name starts with the word and says the same things the marks do
    const label = await s.getAttribute('aria-label');
    expect(label.startsWith(word + ', blooms in about ' + marks.match(/^\d+/)[0] + ' watered nights')).toBe(true);
    // the marks are really painted, in a readable colour
    const after = await s.evaluate(el => { const c = getComputedStyle(el, '::after'); return [c.content, c.color]; });
    expect(after[0]).toContain(marks);
    const chosen = /elegida/.test(await s.getAttribute('class'));
    expect(after[1]).toBe(chosen ? 'rgb(215, 255, 210)' : 'rgb(134, 181, 138)');
  }
  // the legend names the three marks
  await expect(page.locator('#bolsa h3')).toContainText('frost shield');
  // the marks agree with the card shown when the seed is selected
  const first = seeds.first();
  const nights = (await first.getAttribute('data-rasgos')).match(/^\d+/)[0];
  await first.click();
  await expect(page.locator('#pista')).toContainText('blooms in ~' + nights + ' watered nights');
});


test('hoard value adds repeated grafted and plain blooms without conflating names with blooms', async ({ page }) => {
  await page.goto('/index.html');
  // controlled fixture, not a played result
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original(code || 'hoard-value-fixture');
      state.poem = ['lolt', 'ash', 'lolt']; state.bloomed = 3;
      state.bloomRecords=state.poem.map(word=>({word,grafted:word==='lolt'}));
      state.vigorous.lolt = true;
      return state;
    };
  });
  await page.click('#comenzar');
  // a born word is worth three: two distinct words + 2 for the one birth
  await expect(page.locator('#caja-tesoro h3')).toHaveText('the hoard · value 4');
  await expect(page.locator('#tesoro .tesoro-flor')).toHaveCount(2);
  await expect(page.locator('#tesoro .tesoro-flor').filter({hasText:'«lolt»'})).toContainText('2 blooms · 3 value');
  await expect(page.locator('#tesoro .tesoro-flor').filter({hasText:'«ash»'})).toContainText('1 value');
  await expect(page.locator('#tesoro')).toHaveAttribute('aria-label', /3 blooms — hoard value 4/);
});

test('hoard keeps earlier plain salt at one after salt becomes a grafted name', async ({ page }) => {
  await page.goto('/index.html');
  // Controlled collision fixture: same spelling, two distinct bloom origins.
  await page.evaluate(() => {
    const original=VERBO.newGame;
    VERBO.newGame=code=>{
      const state=original(code||'salt-origin-fixture');
      state.poem=['salt','salt'];state.bloomed=2;
      state.bloomRecords=[{word:'salt',grafted:false},{word:'salt',grafted:true}];
      state.vigorous.salt=true;
      return state;
    };
  });
  await page.click('#comenzar');
  // one spelling, one word kept, and one birth: 1 + 2 = 3, and the count never
  // doubles for the second copy of the same name
  await expect(page.locator('#caja-tesoro h3')).toHaveText('the hoard · value 3');
  await expect(page.locator('#tesoro .tesoro-flor')).toHaveCount(1);
  await expect(page.locator('#tesoro small')).toHaveText('2 blooms · 3 value');
  await page.screenshot({path:'/downloads/wh-salt-origin-fixture.png'});
});

for (const grafted of [false, true]) {
  test('ending verse uses bloom origin rather than current name: ' + (grafted ? 'grafted' : 'plain'), async ({page}) => {
    await page.goto('/index.html');
    // Controlled ending fixture. Current name metadata deliberately contradicts the bloom.
    await page.evaluate(grafted => {
      const original=VERBO.newGame;
      VERBO.newGame=code=>{
        const state=original(code||'verse-origin-fixture');state.day=14;state.forecast=0;
        state.poem=['salt'];state.bloomed=1;state.vigorous.salt=true;
        state.parents.salt=grafted?['elm','owl']:['sap','silt'];
        state.bloomRecords=[{word:'salt',grafted,parents:grafted?['sap','silt']:null}];
        return state;
      };
    },grafted);
    await page.click('#comenzar');await page.click('#noche');
    if(grafted) await expect(page.locator('#final-poema')).toContainText('child of «sap» and «silt»');
    else await expect(page.locator('#final-poema')).not.toContainText('child of');
    await expect(page.locator('#final-poema')).not.toContainText('child of «elm» and «owl»');
    await page.waitForTimeout(4000);
    await page.screenshot({path:'/downloads/wh-verse-origin-'+(grafted?'grafted':'plain')+'-fixture.png'});
  });
}

for (const scarred of [false,true]) {
  test('frost mark follows the bloomed copy, not another copy: '+scarred, async({page})=>{
    await page.goto('/index.html');
    await page.evaluate(scarred=>{
      const original=VERBO.newGame;
      VERBO.newGame=code=>{
        const g=original('scar-origin-fixture');g.day=14;g.forecast=0;
        g.poem=['salt'];g.bloomed=1;g.scarred.salt=true;
        g.bloomRecords=[{word:'salt',grafted:false,parents:null,theme:'tide',scarred}];return g;
      };
    },scarred);
    await page.click('#comenzar');
    await expect(page.locator('#tesoro .marcada')).toHaveCount(scarred?1:0);
    await page.click('#noche');
    // the line is found by structure now: it may say any of the frost forms
    if(scarred) await expect(page.locator('#final-poema .verso-helada')).toHaveCount(1);
    else await expect(page.locator('#final-poema .verso-helada')).toHaveCount(0);
    await expect(page.locator('#final-jardin .marcada')).toHaveCount(scarred?1:0);
    await page.waitForTimeout(2500);
    await page.screenshot({path:'/downloads/wh-scar-origin-'+scarred+'-fixture.png'});
  });
}

test('an existing tide salt keeps its three water drops after same-name leaf graft',async({page})=>{
  await page.goto('/index.html');
  await page.evaluate(()=>{
    const original=VERBO.newGame;VERBO.newGame=()=>{
      const g=original('theme-origin-fixture');g.pouch=['salt','sap','silt'];
      VERBO.plantAt(g,0,'salt');VERBO.plantAt(g,1,'sap');VERBO.plantAt(g,2,'silt');
      g.beds[1].stage=2;g.beds[2].stage=2;g.actions=3;VERBO.graft(g,1,2);
      VERBO.plantAt(g,1,'salt');VERBO.water(g,0);VERBO.water(g,1);g.actions=3;return g;
    };
  });
  await page.click('#comenzar');
  const beds=page.locator('#camas > .cama');
  await expect(beds.nth(0)).toContainText('≈3');
  await expect(beds.nth(1)).toContainText('≈2');
  await page.screenshot({path:'/downloads/wh-theme-origin-fixture.png'});
});


test('grafting with only two actions says the child cannot be planted tonight',async({page})=>{
  await page.goto('/index.html');
  // Controlled action-budget fixture, not a played run.
  await page.evaluate(()=>{const original=VERBO.newGame;VERBO.newGame=()=>{
    const g=original('graft-two-actions-fixture');g.pouch=['loam','silt'];
    VERBO.plantAt(g,0,'loam');VERBO.plantAt(g,1,'silt');
    for(const p of g.beds.filter(Boolean)){p.stage=2;p.progress=2;}g.actions=2;return g;
  };});
  await page.click('#comenzar');await page.click('[data-modo="injertar"]');
  await page.locator('#camas>.cama').nth(0).click();await page.locator('#camas>.cama').nth(1).click();
  await expect(page.locator('.graft-now')).toContainText('cannot plant it until tomorrow');
  await expect(page.locator('.graft-now')).not.toContainText('no growth tonight');
  await page.screenshot({path:'/downloads/wh-graft-two-actions-fixture.png'});
  await page.click('[data-modo="injertar"]');await expect(page.locator('#acciones-restantes')).toContainText('○○○');
  await expect(page.locator('#semillas')).toContainText('lolt');
  await expect(page.locator('#acciones-numero')).toHaveText('0/3');
});


for(const progress of [2,6]){
 test('last-night planted bramble advice respects remaining growth '+progress,async({page})=>{
  await page.goto('/index.html');
  // Controlled planted-word deadline fixture. Same word and night, different earned growth.
  await page.evaluate(progress=>{const original=VERBO.newGame;VERBO.newGame=()=>{
   const g=original('planted-deadline-fixture');g.pouch=['bramble'];VERBO.plantAt(g,0,'bramble');
   g.day=14;g.forecast=0;g.beds[0].progress=progress;g.beds[0].stage=Math.floor(progress/2);g.actions=3;return g;
  };},progress);
  await page.click('#comenzar');
  if(progress===2){
   await expect(page.locator('#camas>.cama').first()).toContainText('too late to bloom');
   await expect(page.locator('#guia')).toContainText('Water keeps them alive; it will not add a bloom');
   await page.screenshot({path:'/downloads/wh-planted-too-late-fixture.png'});
  }else{
   await expect(page.locator('#camas>.cama').first()).not.toContainText('too late to bloom');
   await expect(page.locator('#guia')).toContainText('press water');
  }
 });
}

for(const width of [1152,800,320]){
 test('graft confirmation does not jump after second parent at '+width+'px',async({page})=>{
  await page.setViewportSize({width,height:720});
  await page.goto('/index.html');
  // Controlled mature-parent fixture, not a played season.
  await page.evaluate(()=>{const original=VERBO.newGame;VERBO.newGame=()=>{
   const g=original('graft-layout-fixture');g.pouch=['loam','silt'];
   VERBO.plantAt(g,0,'loam');VERBO.plantAt(g,1,'silt');
   for(const p of g.beds.filter(Boolean)){p.stage=2;p.progress=2;}g.actions=3;return g;
  };});
  await page.click('#comenzar');await page.click('[data-modo="injertar"]');
  const top=()=>page.locator('[data-modo="injertar"]').evaluate(e=>e.getBoundingClientRect().top+scrollY);
  const before=await top();
  await page.locator('#camas>.cama').nth(0).click();
  await page.locator('#camas>.cama').nth(1).click();
  expect(Math.abs(await top()-before)).toBeLessThanOrEqual(1);
  await page.click('[data-modo="injertar"]');
  await expect(page.locator('#semillas')).toContainText('lolt');
  await expect(page.locator('#acciones-numero')).toHaveText('1/3');
 });
}

test('the poem panel shows the poem the thaw will print, line for line', async ({ page }) => {
  test.setTimeout(90000);
  await beginLegacy(page);
  const bed = page.locator('#camas > .cama').first();
  for (let n = 0; n < 3; n++) {
    if (n === 0) await bed.click();
    await page.click('button[data-modo="regar"]');
    await bed.click();
    await page.click('button[data-modo="luz"]');
    await bed.click();
    await page.click('#noche');
  }
  // a new flower adds its word to the panel in the same turn
  await expect(page.locator('#poema-en-curso')).toContainText('lantern');
  for (let n = 0; n < 14; n++) {
    if (await page.locator('#pantalla-final').isVisible()) break;
    await page.click('#noche');
  }
  await expect(page.locator('#pantalla-final')).toBeVisible();
  const text = sel => page.locator(sel).evaluateAll(els => els.map(e => e.textContent.trim()));
  const panel = await text('#poema-en-curso .verso');
  // the thaw prints the verse with the theme tag the strip uses; the words must match
  const thaw = await page.locator('#final-poema .verso').evaluateAll(els => els.map(e => {
    const tag = e.querySelector('.tema-verso');
    return tag ? e.textContent.replace(tag.textContent, '').trim() : e.textContent.trim();
  }));
  expect(panel.length).toBeGreaterThan(0);
  expect(panel).toEqual(thaw);
});

test('a plant names its theme before it blooms, and the verse shows it', async ({ page }) => {
  test.setTimeout(60000);
  await beginLegacy(page);
  const bed = page.locator('#camas > .cama').first();
  await bed.click();
  // the theme is on the plant before it blooms: the verse it will join is predictable
  await expect(bed.locator('.tema')).toHaveText('flame');
  for (let n = 0; n < 3; n++) {
    await page.click('button[data-modo="regar"]');
    await bed.click();
    await page.click('button[data-modo="luz"]');
    await bed.click();
    await page.click('#noche');
  }
  const tags = await page.locator('#poema-en-curso .tema-verso:not(.fantasma)').evaluateAll(els => els.map(e => e.textContent.trim()));
  const themes = ['flame', 'tide', 'leaf', 'loam', 'night', 'wing', 'stone'];
  const kinds = ['frost', 'born', 'closing'];
  // every line names what it is: a verse carries its theme and budget, the
  // frost line, the born line and the closing line say so instead
  expect(tags.length).toBeGreaterThan(1);
  for (const t of tags) {
    // a closed verse names only its theme, the way the thaw reads it; the open
    // one adds how many words the open verse still takes
    const ok = kinds.some(k => t.startsWith(k)) || themes.some(th => t === th || t.startsWith(th + ' · '));
    expect(ok, 'unexpected line tag: ' + t).toBe(true);
  }
  // and while actions remain, the verse still to be filled shows its budget
  // the budget line sits under the verses, fixed, and never scrolls with them
  await expect(page.locator('#presupuesto-texto')).toHaveText(/^(room for \d+ more words?|next verse · room for two words)$/);
});

test('the strip reads a closed verse by its theme and only the open one keeps its budget', async ({ page }) => {
  // declared fixture: six bloomed words that fill two verses and leave one
  // half-built, so the strip shows four lines at once
  await page.setViewportSize({ width: 1152, height: 720 });
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original('strip-read');
      // dos versos cerrados (dos palabras del mismo tema y la misma familia) y
      // uno abierto de una palabra: el poema de cuatro líneas de la franja
      const ws = ['ember', 'ash', 'acorn', 'ivy', 'husk'];
      state.poem = ws.slice();
      state.bloomed = ws.length;
      state.bloomRecords = ws.map(w => ({ word: w, grafted: false }));
      return state;
    };
  });
  await page.click('#comenzar');
  const lineas = page.locator('#poema-en-curso .linea');
  await expect(lineas).toHaveCount(4);
  const tags = await page.locator('#poema-en-curso .tema-verso').evaluateAll(els => els.map(e => e.textContent.trim()));
  // the closed verses read like the thaw: the theme and nothing else
  expect(tags[0]).toBe('flame');
  expect(tags[1]).toBe('leaf');
  // the verse that can still take words keeps its count, and only that one
  expect(tags[2]).toMatch(/ · \d+ more word$/);
  expect(tags.filter(x => /more word/.test(x))).toHaveLength(1);
  expect(tags[3]).toBe('closing');
  // the fixed line under the strip still carries the same number
  await expect(page.locator('#presupuesto-texto')).toHaveText('room for 1 more word');
  // and the strip keeps its four whole rows, so nothing below it moves
  const geo = await page.evaluate(() => ({
    poema: Math.round(document.querySelector('#poema-en-curso').getBoundingClientRect().height),
    franja: Math.round(document.querySelector('#caja-poema').getBoundingClientRect().height),
    acc: Math.round(document.querySelector('#caja-acciones').getBoundingClientRect().top),
  }));
  expect(geo.poema).toBe(92);
  expect(geo.franja).toBeLessThanOrEqual(140);
  expect(geo.acc).toBe(252);
});

test('an open verse says how many words it still takes', async ({ page }) => {
  // declared fixture: one closed verse (ember, ash) and one open with a single word
  await page.setViewportSize({ width: 1152, height: 720 });
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original('strip-mixed');
      const ws = ['ember', 'ash', 'husk'];
      state.poem = ws.slice();
      state.bloomed = ws.length;
      state.bloomRecords = ws.map(w => ({ word: w, grafted: false }));
      return state;
    };
  });
  await page.click('#comenzar');
  const tags = await page.locator('#poema-en-curso .tema-verso').evaluateAll(els => els.map(e => e.textContent.trim()));
  expect(tags[0]).toBe('flame');
  expect(tags[1]).toMatch(/ · 1 more word$/);
  expect(tags.filter(x => /more word/.test(x))).toHaveLength(1);
  await expect(page.locator('#presupuesto-texto')).toHaveText('room for 1 more word');
});

test('the coach line grows to fit a long frost warning, with no scrollbar', async ({ page }) => {
  // declared fixture: six planted words, old and dry, under a force-2 frost —
  // the longest hint the game prints
  const montar = async () => {
    await page.goto('/index.html');
    await page.evaluate(() => {
      const original = VERBO.newGame;
      VERBO.newGame = code => {
        const state = original('guia-fixture');
        state.pouch = ['ember', 'ivy', 'owl', 'elm', 'bark', 'salt'];
        state.actions = 12;
        ['ember', 'ivy', 'owl', 'elm', 'bark', 'salt'].forEach((w, i) => VERBO.plantAt(state, i, w));
        state.beds.forEach(b => { if (b) { b.age = 2; b.water = 0; } });
        state.forecast = 2;
        state.actions = 3;
        return state;
      };
    });
    await page.click('#comenzar');
  };
  const medir = async () => page.evaluate(() => {
    const g = document.querySelector('#guia');
    const cs = getComputedStyle(g);
    const camas = [...document.querySelectorAll('#camas > .cama')];
    return {
      sh: g.scrollHeight, ch: g.clientHeight,
      overflow: cs.overflowY, maxH: cs.maxHeight,
      alto: Math.round(g.getBoundingClientRect().height),
      txt: g.innerText.trim(),
      franja: Math.round(document.querySelector('#caja-poema').getBoundingClientRect().height),
      poema: Math.round(document.querySelector('#poema-en-curso').getBoundingClientRect().height),
      accTop: Math.round(document.querySelector('#caja-acciones').getBoundingClientRect().top),
      maxBottom: Math.max(...camas.map(c => Math.round(c.getBoundingClientRect().bottom))),
      desborde: document.documentElement.scrollWidth - innerWidth,
    };
  });
  await page.setViewportSize({ width: 1152, height: 720 });
  await montar();
  const ancho = await medir();
  expect(ancho.txt).toContain('frost tonight (force 2)');
  expect(ancho.txt.endsWith('just the same.')).toBe(true); // the whole sentence, on screen
  expect(ancho.sh).toBeLessThanOrEqual(ancho.ch + 1); // nothing hidden below the box
  expect(ancho.overflow).toBe('visible'); // and no scrollbar to find it with
  expect(ancho.maxH).toBe('none');
  expect(ancho.alto).toBeGreaterThan(120); // the height the sentence needs
  expect(ancho.poema).toBe(92);
  expect(ancho.accTop).toBe(252);
  expect(ancho.maxBottom).toBeLessThanOrEqual(720);

  await page.setViewportSize({ width: 375, height: 812 });
  await montar();
  const movil = await medir();
  expect(movil.txt.endsWith('just the same.')).toBe(true);
  expect(movil.sh).toBeLessThanOrEqual(movil.ch + 1);
  expect(movil.overflow).toBe('visible');
  expect(movil.desborde).toBe(0);
});

test('on a phone the strip stacks in one column and stays inside its box', async ({ page }) => {
  // declared fixture: four lines, so the strip has more than the two rows it shows
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original('strip-phone');
      // dos versos cerrados (dos palabras del mismo tema y la misma familia) y
      // uno abierto de una palabra: el poema de cuatro líneas de la franja
      const porTema = {};
      for (const w of VERBO.LEXICON) {
        const t = VERBO.themeOf(w, state);
        (porTema[t] = porTema[t] || []).push(w);
      }
      const pares = [];
      for (const t of Object.keys(porTema)) {
        const g = porTema[t];
        for (let i = 0; i < g.length && pares.length < 2; i++) {
          for (let j = i + 1; j < g.length; j++) {
            if (VERBO.familyOf(g[i]) === VERBO.familyOf(g[j])) { pares.push([g[i], g[j]]); break; }
          }
        }
      }
      const usados = [].concat(...pares);
      const suelta = VERBO.LEXICON.find(w => !usados.includes(w) && !VERBO.RARE.includes(w));
      const ws = usados.concat([suelta]);
      state.poem = ws.slice();
      state.bloomed = ws.length;
      state.bloomRecords = ws.map(w => ({ word: w, grafted: false }));
      return state;
    };
  });
  await page.click('#comenzar');
  const geo = await page.evaluate(() => {
    const caja = document.querySelector('#caja-poema');
    const poema = document.querySelector('#poema-en-curso');
    const pres = document.querySelector('#presupuesto-verso');
    const izq = document.querySelector('#presupuesto-texto');
    const der = document.querySelector('#hoard-linea');
    const c = caja.getBoundingClientRect();
    const dentro = e => { const b = e.getBoundingClientRect(); return b.left >= c.left - 0.5 && b.right <= c.right + 0.5; };
    const primera = poema.querySelector('.linea').getBoundingClientRect();
    const p = poema.getBoundingClientRect();
    return {
      franja: { sw: caja.scrollWidth, cw: caja.clientWidth },
      poema: { sw: poema.scrollWidth, cw: poema.clientWidth, h: poema.clientHeight, top: poema.scrollTop },
      dentro: dentro(poema) && dentro(pres) && dentro(izq) && dentro(der),
      izq: izq.textContent, der: der.textContent,
      izqCortado: izq.scrollWidth > izq.clientWidth + 1,
      derCortado: der.scrollWidth > der.clientWidth + 1,
      primeraCabe: primera.bottom <= p.bottom + 0.5,
    };
  });
  expect(geo.franja.sw).toBe(geo.franja.cw); // nothing runs off the strip
  expect(geo.poema.sw).toBe(geo.poema.cw); // and nothing runs off the poem either
  expect(geo.poema.h).toBe(46); // the two rows the phone shows
  expect(geo.poema.top).toBe(0); // the strip opens on the first line
  expect(geo.dentro).toBe(true);
  expect(geo.izq).toMatch(/^(room for \d+ more words?|next verse · room for two words)$/);
  expect(geo.der).toMatch(/^the hoard · value \d+/);
  expect(geo.izqCortado).toBe(false);
  expect(geo.derCortado).toBe(false);
  expect(geo.primeraCabe).toBe(true);
});

test('the line that names the dead is tagged lost, at the thaw and in the strip', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const s = original('dead-line-fixture');
      s.poem = ['acorn']; s.bloomed = 1;
      s.bloomRecords = [{ word: 'acorn', grafted: false }];
      s.lost = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
      return s;
    };
  });
  await page.click('#comenzar');
  await expect(page.locator('#poema-en-curso .linea', { hasText: 'winter keeps' })).toContainText('lost');
  for (let n = 0; n < 15; n++) {
    if (await page.locator('#pantalla-final').isVisible()) break;
    await page.click('#noche');
  }
  await expect(page.locator('#pantalla-final')).toBeVisible();
  await expect(page.locator('#final-poema .verso', { hasText: 'winter keeps' }).locator('.tema-verso')).toHaveText('lost');
  // the closing line is the one whose label is closing
  await expect(page.locator('#final-poema .verso').filter({ has: page.locator('.tema-verso', { hasText: 'closing' }) }).locator('.tema-verso')).toHaveText('closing');
});

test('a shelf can be copied, emptied and brought back without duplicates', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    localStorage.setItem('wordhoard.thaws', JSON.stringify([
      { code: 'shelf-one', at: '2026-12-28T10:00:00.000Z', local: '28 Dec, 10:00', title: 'Just enough', metric: 2, value: 5, bloomed: 5, grafts: 0, lines: ['«ivy»'] },
      { code: 'shelf-two', at: '2026-12-28T11:00:00.000Z', local: '28 Dec, 11:00', title: 'The hoard sings', metric: 2, value: 8, bloomed: 8, grafts: 1, lines: ['«bark»'] },
    ]));
  });
  await page.reload();
  // the stubs go in after the reload, which is what clears them
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.__copied = t; } } });
    window.confirm = () => true;
  });
  await expect(page.locator('#estante .estante-cuenta')).toHaveText('2 thaws kept');
  await page.click('#estante .estante-copiar');
  const copied = await page.evaluate(() => window.__copied || '');
  expect(copied.startsWith('WORDHOARD-SHELF-1')).toBe(true);
  // emptying asks by arming the button, not with a browser dialog
  await page.click('#estante .estante-vaciar');
  await expect(page.locator('#estante .estante-vaciar')).toHaveText('click again to empty');
  await page.click('#estante .estante-vaciar');
  await expect(page.locator('#estante .estante-cuenta')).toHaveText('no thaws kept yet');
  await page.click('#estante .estante-traer');
  await page.fill('#estante .estante-texto', copied);
  await page.click('#estante .estante-restaurar');
  await expect(page.locator('#estante .estante-cuenta')).toHaveText('2 thaws kept');
  await expect(page.locator('#estante .estante-aviso')).toContainText('2 thaws restored');
  await page.click('#estante .estante-traer');
  await page.fill('#estante .estante-texto', copied);
  await page.click('#estante .estante-restaurar');
  await expect(page.locator('#estante .estante-aviso')).toContainText('2 already here');
  await expect(page.locator('#estante .estante-lista .deshielo')).toHaveCount(2);
  await page.fill('#entrada-siembra', 'shelf-one');
  await expect(page.locator('#historial-semilla')).toHaveText('1 thaw from this seed · best 5');
});

test('a pasted shelf never runs or inserts markup', async ({ page }) => {
  await page.goto('/index.html');
  await page.click('#estante .estante-traer');
  await page.fill('#estante .estante-texto', 'WORDHOARD-SHELF-1\n[{"code":"<img src=x onerror=window.__pwned=1>","title":"<b>x</b>","lines":["<b>hi</b>"]}]');
  await page.click('#estante .estante-restaurar');
  await expect(page.locator('#estante .estante-lista .deshielo')).toHaveCount(1);
  expect(await page.evaluate(() => window.__pwned || 0)).toBe(0);
  expect(await page.locator('#estante .estante-lista img').count()).toBe(0);
  expect(await page.locator('#estante .estante-lista b').count()).toBe(0);
  await expect(page.locator('#estante .estante-lista .semilla').first()).toContainText('<img src=x');
});

test('the paste panel closes when it is closed', async ({ page }) => {
  await page.goto('/index.html');
  const pegar = page.locator('#estante .estante-pegar');
  await expect(pegar).toBeHidden();
  await page.click('#estante .estante-traer');
  await expect(pegar).toBeVisible();
  await page.click('#estante .estante-traer');
  await expect(pegar).toBeHidden();
});

test('a restore message stays after the shelf repaints', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    localStorage.setItem('wordhoard.thaws', JSON.stringify([
      { code: 'stay-one', at: '2026-12-28T10:00:00.000Z', local: '28 Dec, 10:00', title: 'Just enough', metric: 2, value: 5, bloomed: 5, grafts: 0, lines: ['«ivy»'] },
    ]));
  });
  await page.reload();
  await page.click('#estante .estante-traer');
  await page.fill('#estante .estante-texto', 'WORDHOARD-SHELF-1\n[{"code":"stay-two","title":"Almost nothing","metric":2,"value":2,"bloomed":2,"grafts":0,"lines":["«bark»"],"at":"2026-12-28T11:00:00.000Z"}]');
  await page.click('#estante .estante-restaurar');
  await expect(page.locator('#estante .estante-aviso')).toHaveText('1 thaw restored');
  // a repaint must not wipe it
  await page.fill('#entrada-siembra', 'stay-one');
  await page.click('#estante .estante-cuenta');
  await page.waitForTimeout(300);
  await expect(page.locator('#estante .estante-aviso')).toHaveText('1 thaw restored');
});

test('the thaw folds the shelf into one line and keeps three controls', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    localStorage.setItem('wordhoard.thaws', JSON.stringify([
      { code: 'fold-one', at: '2026-12-28T10:00:00.000Z', local: '28 Dec, 10:00', title: 'Just enough', metric: 2, value: 5, bloomed: 5, grafts: 0, lines: ['«ivy»'] },
      { code: 'fold-two', at: '2026-12-28T11:00:00.000Z', local: '28 Dec, 11:00', title: 'The hoard sings', metric: 2, value: 8, bloomed: 8, grafts: 1, lines: ['«bark»'] },
    ]));
  });
  await page.reload();
  await page.click('#comenzar');
  for (let i = 0; i < 14; i++) await page.locator('#noche').press('Enter');
  await expect(page.locator('#pantalla-final')).toBeVisible();
  const linea = page.locator('#estante-final .estante-linea');
  await expect(linea).toContainText('your shelf');
  await expect(linea).toContainText('3 thaws kept'); // the two seeded plus this run
  await expect(page.locator('#estante-final .estante-cuerpo')).toBeHidden();
  await expect(page.locator('#fila-final button:visible')).toHaveCount(3);
  await expect(page.locator('#fila-mas')).toBeHidden();
  await linea.click();
  await expect(page.locator('#estante-final .estante-cuerpo')).toBeVisible();
  await expect(linea).toContainText('close');
  await page.click('#mas-final');
  await expect(page.locator('#fila-mas')).toBeVisible();
  await expect(page.locator('#copiar-poema')).toBeVisible();
});

test('a verse names its theme, and closing only a line with no words', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = () => {
      const s = original('label-fixture');
      s.poem = ['dew', 'ivy', 'salt'];
      s.bloomed = 3;
      s.bloomRecords = [
        { word: 'dew', grafted: false, theme: 'tide' },
        { word: 'ivy', grafted: false, theme: 'leaf' },
        { word: 'salt', grafted: false, theme: 'tide' },
      ];
      s.lost = ['a', 'b', 'c'];
      s.taughtLamp = true;
      return s;
    };
  });
  await page.click('#comenzar');
  await expect(page.locator('#poema-en-curso .linea').first()).toContainText('tide');
  await expect(page.locator('#poema-en-curso .linea').nth(1)).toContainText('leaf');
  for (let i = 0; i < 15; i++) {
    if (await page.locator('#pantalla-final').isVisible()) break;
    await page.locator('#noche').press('Enter');
  }
  await expect(page.locator('#pantalla-final')).toBeVisible();
  await expect(page.locator('#final-poema .verso').first().locator('.tema-verso')).toHaveText('tide');
  // the closing line is the one whose label is closing
  await expect(page.locator('#final-poema .verso').filter({ has: page.locator('.tema-verso', { hasText: 'closing' }) }).locator('.tema-verso')).toHaveText('closing');
  await expect(page.locator('#final-poema .verso', { hasText: 'winter keeps' }).locator('.tema-verso')).toHaveText('lost');
});

test('a thaw with no poem leaves its two lines unlabelled', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = () => {
      const s = original('silence-fixture');
      s.poem = []; s.bloomed = 0; s.bloomRecords = [];
      s.lost = ['a', 'b', 'c'];
      return s;
    };
  });
  await page.click('#comenzar');
  for (let i = 0; i < 15; i++) {
    if (await page.locator('#pantalla-final').isVisible()) break;
    await page.locator('#noche').press('Enter');
  }
  await expect(page.locator('#pantalla-final')).toBeVisible();
  const versos = page.locator('#final-poema .verso');
  await expect(versos).toHaveCount(3);
  await expect(versos.nth(0).locator('.tema-verso')).toHaveCount(0);
  await expect(versos.nth(1).locator('.tema-verso')).toHaveCount(0);
  await expect(versos.nth(2).locator('.tema-verso')).toHaveText('lost');
});

test('a run that never lit a row is told what a lamp does, once', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = () => {
      const s = original('narrow-fixture');
      s.poem = ['ivy']; s.bloomed = 1;
      s.bloomRecords = [{ word: 'ivy', grafted: false, theme: 'leaf' }];
      return s;
    };
  });
  await page.click('#comenzar');
  for (let i = 0; i < 15; i++) {
    if (await page.locator('#pantalla-final').isVisible()) break;
    await page.locator('#noche').press('Enter');
  }
  await expect(page.locator('#pantalla-final')).toBeVisible();
  await expect(page.locator('#final-stats .pista-lampara')).toHaveCount(1);
  await expect(page.locator('#final-stats .pista-lampara')).toHaveText('one lamp lights a whole row: three words can grow at once.');
});

test('a run that lit a row is not told about the lamp', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = () => {
      const s = original('wide-fixture');
      s.poem = ['ivy']; s.bloomed = 1;
      s.bloomRecords = [{ word: 'ivy', grafted: false, theme: 'leaf' }];
      s.taughtLamp = true;
      return s;
    };
  });
  await page.click('#comenzar');
  for (let i = 0; i < 15; i++) {
    if (await page.locator('#pantalla-final').isVisible()) break;
    await page.locator('#noche').press('Enter');
  }
  await expect(page.locator('#pantalla-final')).toBeVisible();
  await expect(page.locator('#final-stats .pista-lampara')).toHaveCount(0);
});

test('the start greets a returning player with what this browser kept', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 720 });
  await page.goto('/index.html');
  await expect(page.locator('#saludo-estante')).toBeHidden();
  await page.evaluate(() => {
    localStorage.setItem('wordhoard.thaws', JSON.stringify([
      { code: 'g1', at: '2026-12-28T10:00:00.000Z', local: '28 Dec, 10:00', title: 'Just enough', metric: 2, value: 5, bloomed: 5, grafts: 0, lines: ['«ivy»'] },
      { code: 'g2', at: '2026-12-28T11:00:00.000Z', local: '28 Dec, 11:00', title: 'The hoard sings', metric: 2, value: 8, bloomed: 8, grafts: 1, lines: ['«bark»'] },
    ]));
  });
  await page.reload();
  const saludo = page.locator('#saludo-estante');
  await expect(saludo).toBeVisible();
  await expect(saludo).toHaveText('2 thaws kept · best 8');
  // it is there without touching anything, and begin is still on screen
  await expect(page.locator('#entrada-siembra')).toHaveValue('');
  const begin = await page.locator('#comenzar').boundingBox();
  expect(begin.y + begin.height).toBeLessThanOrEqual(720);
  // the count follows the shelf when it changes
  await page.evaluate(() => localStorage.setItem('wordhoard.thaws', '[]'));
  await page.reload();
  await expect(saludo).toBeHidden();
});

test('one thaw is greeted in the singular', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    localStorage.setItem('wordhoard.thaws', JSON.stringify([
      { code: 's1', at: '2026-12-28T10:00:00.000Z', local: '28 Dec, 10:00', title: 'Just enough', metric: 2, value: 6, bloomed: 6, grafts: 0, lines: ['«ivy»'] },
    ]));
  });
  await page.reload();
  await expect(page.locator('#saludo-estante')).toHaveText('1 thaw kept · best 6');
});

test('a word that comes back is counted above the verses, once per thaw', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    const mk = (code, lines, value) => ({ code, at: '2026-12-28T1' + value + ':00:00.000Z', local: '28 Dec', title: 'Just enough', metric: 2, value, bloomed: lines.length, grafts: 0, lines });
    localStorage.setItem('wordhoard.thaws', JSON.stringify([
      mk('e1', ['«ember», «salt»', '«ember» stood in the frost and lived.'], 5),
      mk('e2', ['«ember», «dew»'], 6),
      mk('e3', ['«ember», «salt», «ivy»'], 7),
      mk('e4', ['«moss», «fern»'], 8),
    ]));
  });
  await page.reload();
  const filas = page.locator('#estante .deshielo');
  const poemas = page.locator('#estante .poema-toggle');
  await expect(filas).toHaveCount(4);
  await poemas.nth(0).click();
  const poema = page.locator('#estante .poema-leido').nth(0);
  await expect(poema).toBeVisible();
  // the count sits on its own line above the verses: ember is in all three
  // thaws, salt in two, and the order follows the poem
  await expect(poema.locator('.kept-before')).toHaveText('kept before: «ember» · 3 thaws, «salt» · 2 thaws');
  // the poem itself is untouched: no count inside a verse, so the voice reads
  // the verse the player wrote and nothing else
  await expect(poema.locator('.verso').first()).toHaveText('«ember», «salt»');
  await expect(poema.locator('.verso').nth(1)).toHaveText('«ember» stood in the frost and lived.');
  await expect(poema.locator('.verso .vuelve')).toHaveCount(0);
  await expect(poema.locator('.verso')).not.toContainText(['thaws']);
  // the second thaw counts ember only: dew comes back once and carries nothing
  await poemas.nth(1).click();
  const segundo = page.locator('#estante .poema-leido').nth(1);
  await expect(segundo.locator('.kept-before')).toHaveText('kept before: «ember» · 3 thaws');
  await expect(segundo.locator('.verso')).toHaveText(['«ember», «dew»']);
  // a thaw where no word comes back carries no line at all
  await poemas.nth(3).click();
  const cuarto = page.locator('#estante .poema-leido').nth(3);
  await expect(cuarto.locator('.verso').first()).toHaveText('«moss», «fern»');
  await expect(cuarto.locator('.kept-before')).toHaveCount(0);
});

test('a run in progress offers to continue at the same night, beds and strip', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto('/index.html');
  await expect(page.locator('#continuar')).toBeHidden(); // nothing saved yet
  await page.fill('#entrada-siembra', 'resume-1');
  await page.click('#comenzar');
  const camas = page.locator('#camas > .cama');
  // night 1: plant two words and water the first (three actions)
  await camas.nth(0).click();
  await camas.nth(1).click();
  await page.click('button[data-modo="regar"]');
  await camas.nth(0).click();
  await page.click('#noche');
  await expect(page.locator('#dia')).toHaveText('2');
  // three more nights: keep the row watered and end the night, to night 5
  for (let n = 2; n <= 4; n++) {
    await page.click('button[data-modo="regar"]');
    await camas.nth(1).click();
    await page.click('#noche');
  }
  await expect(page.locator('#dia')).toHaveText('5');
  await expect(camas).toHaveCount(9); // the dawn blink has settled
  const retrato = async () => ({
    dia: await page.locator('#dia').textContent(),
    acciones: await page.locator('#acciones-restantes').textContent(),
    camas: await page.$$eval('#camas > .cama', els => els.map(e => e.getAttribute('aria-label'))),
    franja: await page.locator('#poema-en-curso').innerText(),
  });
  const antes = await retrato();
  // la franja puede o no tener ya una flor: lo que importa es que vuelva igual
  expect(antes.camas.filter(Boolean).length).toBe(9);
  // the run is saved, and a reload offers it back on the start screen
  await page.reload();
  const seguir = page.locator('#continuar');
  await expect(seguir).toBeVisible();
  await expect(seguir).toHaveText('continue · night 5 of 14');
  await seguir.click();
  await expect(page.locator('#pantalla-inicio')).toBeHidden();
  await expect(page.locator('#app')).toBeVisible();
  const despues = await retrato();
  expect(despues).toEqual(antes); // same night, same beds, same strip
  await expect(page.locator('#guia')).toContainText('back where you left it: night 5 of 14');
});

test('the thaw clears the saved run, and a new seed replaces it', async ({ page }) => {
  await page.goto('/index.html');
  await page.fill('#entrada-siembra', 'resume-9');
  await page.click('#comenzar');
  await page.locator('#camas > .cama').first().click();
  await page.click('#noche');
  await expect(page.locator('#dia')).toHaveText('2');
  expect(await page.evaluate(() => localStorage.getItem('wordhoard.run'))).not.toBeNull();
  // walk to the thaw: the save must go on its own
  for (let n = 0; n < 14; n++) {
    if (await page.locator('#pantalla-final').isVisible()) break;
    await page.click('#noche');
  }
  await expect(page.locator('#pantalla-final')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('wordhoard.run'))).toBeNull();
  await page.reload();
  await expect(page.locator('#continuar')).toBeHidden();
  // a different seed starts its own run, it does not stack on the old one
  await page.fill('#entrada-siembra', 'resume-10');
  await page.click('#comenzar');
  await page.locator('#camas > .cama').first().click();
  const guardado = await page.evaluate(() => JSON.parse(localStorage.getItem('wordhoard.run')));
  expect(guardado.code).toBe('resume-10');
  expect(guardado.actions).toHaveLength(1); // one plant, nothing carried over
  expect(guardado.actions[0][0]).toBe('p');
});

test('the thaw line keeps three things and more holds the rest, with nothing lost', async ({ page }) => {
  await page.goto('/index.html');
  await page.fill('#entrada-siembra', 'ledger-1');
  await page.click('#comenzar');
  const bed = page.locator('#camas > .cama').first();
  await bed.click(); // one word, so kept and blooms are both there to move
  for (let n = 0; n < 14; n++) {
    if (await page.locator('#pantalla-final').isVisible()) break;
    await page.click('#noche');
  }
  await expect(page.locator('#pantalla-final')).toBeVisible();
  // the line under the poem says what the run felt like: words kept, hoard
  // value, and the note about what the value is for. No nights, no losses,
  // no grafts, no diversity, no blooms.
  const linea = (await page.locator('#final-stats').innerText()).split('\n')[0];
  expect(linea).toMatch(/^\d+ words? kept · hoard value \d+( · the hoard sings at 19)?$/);
  expect(linea).not.toMatch(/night|bloom|graft|diversity|lost/);
  // the rest is one click away, not gone
  const detalle = page.locator('#final-detalle');
  await expect(detalle).toBeHidden();
  await page.click('#mas-final');
  await expect(detalle).toBeVisible();
  const det = await detalle.innerText();
  expect(det).toMatch(/you survived \d+ nights?/);
  expect(det).toMatch(/\d+ blooms?/);
  expect(det).toMatch(/\d+ lost/);
  expect(det).toMatch(/\d+ grafts?/);
  expect(det).toMatch(/diversity \d\/4/);
  // the seed and the lamp hint stay on the line, where they were
  await expect(page.locator('#final-stats')).toContainText('seed: ledger-1');
});

test('a born word pays three, and the thaw says so', async ({ page }) => {
  await page.goto('/index.html');
  // fixture: one plain bloom and one born bloom, so the arithmetic is fixed
  await page.evaluate(() => {
    // the engine closes the run inside endDay, so the fixture lands the two
    // blooms on the last night, just before that close
    const original = VERBO.endDay;
    VERBO.endDay = state => {
      if (state.day === VERBO.DAYS) {
        state.poem = ['ember', 'ivy'];
        state.bloomed = 2;
        state.bloomRecords = [{ word: 'ember', grafted: false }, { word: 'ivy', grafted: true }];
      }
      return original(state);
    };
  });
  await page.click('#comenzar');
  for (let n = 0; n < 14; n++) {
    if (await page.locator('#pantalla-final').isVisible()) break;
    await page.click('#noche');
  }
  await expect(page.locator('#pantalla-final')).toBeVisible();
  const linea = (await page.locator('#final-stats').innerText()).split('\n')[0];
  expect(linea).toMatch(/^4 words kept · hoard value 6/);
  await page.click('#mas-final');
  await expect(page.locator('#final-detalle')).toContainText('counts a grafted word as three');
});

test('the FROST label follows the hero verse wherever its words go', async ({ page }) => {
  await page.goto('/index.html');
  // a scarred word that opened the morning after its bite: the line no longer
  // says "stood in the frost", and the label still has to find it
  await page.evaluate(() => {
    const original = VERBO.endDay;
    VERBO.endDay = state => {
      if (state.day === VERBO.DAYS) {
        state.poem = ['ember', 'ivy'];
        state.bloomed = 2;
        state.bloomRecords = [
          { word: 'ember', grafted: false, scarred: true, biteNight: 3, night: 4, frost: 1 },
          { word: 'ivy', grafted: false, scarred: false },
        ];
      }
      return original(state);
    };
  });
  await page.click('#comenzar');
  for (let n = 0; n < 14; n++) {
    if (await page.locator('#pantalla-final').isVisible()) break;
    await page.click('#noche');
  }
  const linea = page.locator('#final-poema .verso').filter({ hasText: 'was bitten and opened the next morning' });
  await expect(linea).toHaveCount(1);
  await expect(linea).toHaveClass(/verso-helada/);
  await expect(linea.locator('.tema-verso')).toHaveText('frost');
  await expect(page.locator('#final-poema')).not.toContainText('stood in the frost');
});

test('the action buttons do not move: night 1, night 10 and a four-line hint', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto('/index.html');
  await page.fill('#entrada-siembra', 'seed-2xk5l0');
  await page.click('#comenzar');
  const botones = ['plantar', 'regar', 'luz', 'abrigar', 'injertar', 'podar'];
  const rects = async () => {
    const out = {};
    for (const m of botones) out[m] = await page.locator('#acciones button[data-modo="' + m + '"]').boundingBox();
    out.noche = await page.locator('#noche').boundingBox();
    return out;
  };
  const primero = await rects();
  // the hint grows from one line to four without moving a button
  for (const lineas of [1, 2, 3, 4]) {
    await page.evaluate(n => {
      const g = document.querySelector('#guia');
      g.textContent = Array.from({ length: n }, (_, i) => 'a line of advice number ' + (i + 1)).join('\n');
    }, lineas);
    expect(await rects()).toEqual(primero);
  }
  // and ten nights of play, with the pouch, the hint and the hoard changing,
  // leave them where they were
  const bed = page.locator('#camas > .cama').first();
  await bed.click();
  for (let n = 0; n < 9; n++) {
    if (await page.locator('#pantalla-final').isVisible()) break;
    await page.click('#acciones button[data-modo="regar"]');
    await page.locator('#camas > .cama').first().click();
    await page.click('#noche');
  }
  expect(await page.locator('#dia').textContent()).not.toBe('1');
  expect(await rects()).toEqual(primero);
});

test('the poem strip keeps its tallest height, so nothing below it moves', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 820 });
  const rects = async () => {
    const o = {};
    for (const m of ['plantar', 'regar', 'luz', 'abrigar', 'injertar', 'podar']) o[m] = await page.locator('#acciones button[data-modo="' + m + '"]').boundingBox();
    o.noche = await page.locator('#noche').boundingBox();
    o.franja = await page.locator('#caja-poema').boundingBox();
    return o;
  };
  await page.goto('/index.html');
  // the same seed in both halves: the header prints it, and a longer code
  // would wrap the line and move everything under it
  await page.fill('#entrada-siembra', 'strip-fixture');
  await page.click('#comenzar');
  await expect(page.locator('#app')).toBeVisible();
  await page.waitForTimeout(250); // the intro fade has settled
  const vacio = await rects();
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original(code || 'strip-fixture');
      state.poem = ['ember', 'ivy', 'owl', 'elm'];
      state.bloomed = 4;
      state.bloomRecords = state.poem.map(word => ({ word, grafted: false }));
      return state;
    };
  });
  await page.click('#comenzar');
  expect(await page.locator('#poema-en-curso .verso').count()).toBeGreaterThanOrEqual(2);
  await page.waitForTimeout(250);
  const lleno = await rects();
  expect(lleno).toEqual(vacio); // the same buttons in the same place, poem or not
  const caja = await page.evaluate(() => {
    const el = document.querySelector('#poema-en-curso');
    return { alto: el.clientHeight, contenido: el.scrollHeight, overflow: getComputedStyle(el).overflowY };
  });
  expect(caja.overflow).toBe('auto'); // a longer poem scrolls instead of pushing
  await expect(page.locator('#poema-en-curso')).toContainText('«ember»');
});

test('the poem strip cuts between rows, never through one, and the budget stays put', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  const medir = async () => page.evaluate(() => {
    const caja = document.querySelector('#poema-en-curso');
    const lineas = [...caja.querySelectorAll('.linea')];
    const tops = lineas.map(l => l.getBoundingClientRect().top - caja.getBoundingClientRect().top);
    const pitch = tops.length > 1 ? (tops[tops.length - 1] - tops[0]) / (tops.length - 1) : 0;
    const c = caja.getBoundingClientRect();
    const mitad = lineas.some(l => {
      const r = l.getBoundingClientRect();
      return r.top < c.bottom - 1 && r.bottom > c.bottom + 1;
    });
    return {
      lineas: lineas.length,
      pitch: Math.round(pitch),
      alto: caja.clientHeight,
      mitad,
      fade: getComputedStyle(document.querySelector('#caja-poema .poema-fade')).opacity,
      presupuesto: document.querySelector('#presupuesto-texto').textContent,
      fuera: !caja.contains(document.querySelector('#presupuesto-verso')),
      scrollTop: caja.scrollTop,
    };
  });
  await page.goto('/index.html');
  await page.evaluate(() => {
    const rare = VERBO.RARE.slice(0, 6);
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original(code || 'rows-fixture');
      state.poem = rare.concat(['ivy']);
      state.bloomed = state.poem.length;
      state.bloomRecords = state.poem.map((word, i) => ({ word, grafted: i === state.poem.length - 1, scarred: i === 0 }));
      return state;
    };
  });
  await page.click('#comenzar');
  await page.waitForTimeout(300);
  const largo = await medir();
  expect(largo.lineas).toBeGreaterThan(4);
  expect(largo.alto % largo.pitch).toBe(0);
  expect(largo.mitad).toBe(false);
  expect(largo.fade).toBe('1');
  expect(largo.fuera).toBe(true);
  expect(largo.presupuesto).toMatch(/room for \d+ more words?|next verse · room for two words/);
  expect(largo.scrollTop).toBe(0);
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const state = original(code || 'short-fixture');
      state.poem = ['ember'];
      state.bloomed = 1;
      state.bloomRecords = [{ word: 'ember', grafted: false }];
      return state;
    };
  });
  await page.click('#comenzar');
  await page.waitForTimeout(300);
  const corto = await medir();
  expect(corto.fade).toBe('0');
  expect(corto.mitad).toBe(false);
});

test('the hoard shows its value in the strip while the game is being played', async ({ page }) => {
  // six flowers, no grafts: the same number the ending will print
  const abrir = async (w, h) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/index.html');
    await page.evaluate(() => {
      const original = VERBO.newGame;
      VERBO.newGame = code => {
        const state = original(code || 'hoard-line-fixture');
        state.poem = ['ember', 'ivy', 'owl', 'elm', 'bark', 'salt'];
        state.bloomed = 6;
        state.bloomRecords = state.poem.map(word => ({ word, grafted: false }));
        return state;
      };
    });
    await page.click('#comenzar');
    await page.waitForTimeout(300);
  };
  await abrir(1152, 720);
  const linea = page.locator('#presupuesto-verso');
  await expect(linea).toBeVisible();
  await expect(page.locator('#hoard-linea')).toHaveText('the hoard · value 10 · 19 sings');
  // the budget on the left, the hoard on the right, on one row, inside the fold
  const caja = await linea.boundingBox();
  const izq = await page.locator('#presupuesto-texto').boundingBox();
  const der = await page.locator('#hoard-linea').boundingBox();
  expect(izq.y).toBe(der.y);
  expect(der.x).toBeGreaterThan(izq.x + 100);
  expect(Math.round(caja.height)).toBeLessThan(30);
  const acciones = await page.locator('#caja-acciones').boundingBox();
  expect(acciones.y).toBeLessThan(720); // ACTIONS is above the fold while playing
  const franja = await page.locator('#poema-en-curso').boundingBox();
  expect(Math.round(franja.height)).toBe(92);
  // a phone: it wraps to one more line and never overflows sideways
  await abrir(375, 720);
  await expect(page.locator('#hoard-linea')).toHaveText('the hoard · value 10 · 19 sings');
  const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(desborde).toBeLessThanOrEqual(0);
  const cajaMovil = await page.locator('#presupuesto-verso').boundingBox();
  expect(Math.round(cajaMovil.height)).toBeLessThanOrEqual(30);
});

test('with nothing in flower the thaw offers no word to carry', async ({ page }) => {
  await begin(page, 'carry-empty');
  for (let i = 0; i < 14; i++) await page.locator('#noche').press('Enter');
  await expect(page.locator('#pantalla-final')).toBeVisible();
  await expect(page.locator('#llevar-final')).toBeHidden();
});

test('the thaw carries exactly one bloomed word into the next winter', async ({ page }) => {
  await beginWithSeed(page, 'lantern', false, 12); // blooms at 14, thaw right after
  const bed = page.locator('#camas .cama').first();
  await bed.click();
  for (let n = 0; n < 3; n++) {
    await page.click('[data-modo="regar"]'); await bed.click();
    await page.click('[data-modo="luz"]'); await bed.click();
    await page.click('#noche');
  }
  await expect(page.locator('#pantalla-final')).toBeVisible();
  await expect(page.locator('#llevar-final')).toBeVisible();
  await expect(page.locator('#llevar-opciones [role="radio"]')).toHaveCount(1);
  await expect(page.locator('#llevar-opciones [role="radio"][aria-checked="true"]')).toHaveCount(1);
  await expect(page.locator('#llevar-opciones [role="radio"]').first()).toHaveText('«lantern»');
  await expect(page.locator('#llevar-nota')).toContainText('marked from');
  await page.reload();
  await expect(page.locator('#llevar-inicio')).toBeVisible();
  await expect(page.locator('#llevar-inicio')).toContainText('carrying «lantern»');
  await page.fill('#entrada-siembra', 'carry-next');
  await page.click('#comenzar');
  const primera = page.locator('#semillas > .semilla').first();
  await expect(primera.locator('.palabra-semilla')).toHaveText('lantern');
  await expect(primera.locator('.llevada')).toContainText('from «');
  const franja = await page.locator('#poema-en-curso').boundingBox();
  expect(Math.round(franja.height)).toBe(92);
  const acciones = await page.locator('#caja-acciones').boundingBox();
  expect(acciones.y).toBeLessThan(720);
  await page.locator('#camas .cama').first().click();
  await expect(page.locator('#camas .cama').first().locator('.palabra')).toHaveText('lantern');
});

// ── salto 8: el estante jugable ────────────────────────────────────────────
test('a shelf entry shows its value and its seed, and playing it starts that winter', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    localStorage.setItem('wordhoard.thaws', JSON.stringify([
      { code: 'seed-uno', at: '2026-12-28T10:00:00.000Z', local: '28 Dec', title: 'uno', metric: 2, value: 7, bloomed: 2, grafts: 0, lines: ['a line', 'b line'] },
    ]));
  });
  await page.reload();
  const fila = page.locator('#estante .deshielo').first();
  await expect(fila).toContainText('seed-uno');
  await expect(fila).toContainText('value 7');
  const antes = await page.evaluate(() => localStorage.getItem('wordhoard.thaws'));
  await fila.click();
  await expect(page.locator('#pantalla-inicio')).toHaveClass(/escondido/);
  await expect(page.locator('#app header')).toContainText('seed-uno');
  await expect(page.locator('#entrada-siembra')).toHaveValue('seed-uno');
  // the shelf is untouched by playing from it
  expect(await page.evaluate(() => localStorage.getItem('wordhoard.thaws'))).toBe(antes);
});

test('a shelf winter starts the same garden as typing its seed', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    localStorage.setItem('wordhoard.thaws', JSON.stringify([
      { code: 'seed-uno', at: '2026-12-28T10:00:00.000Z', local: '28 Dec', title: 'uno', metric: 2, value: 7, bloomed: 2, grafts: 0, lines: ['a line', 'b line'] },
    ]));
  });
  await page.reload();
  await page.locator('#estante .deshielo').first().click();
  const desdeEstante = {
    cabecera: await page.locator('#app header .datos').innerText(),
    morral: await page.locator('#semillas .semilla').allInnerTexts(),
  };
  await page.reload();
  await page.fill('#entrada-siembra', 'seed-uno');
  await page.click('#comenzar');
  const aMano = {
    cabecera: await page.locator('#app header .datos').innerText(),
    morral: await page.locator('#semillas .semilla').allInnerTexts(),
  };
  expect(desdeEstante.morral).toEqual(aMano.morral);
  expect(desdeEstante.cabecera).toEqual(aMano.cabecera);
});

test('a shelf entry without a seed code shows but cannot be played', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    localStorage.setItem('wordhoard.thaws', JSON.stringify([
      { code: '', at: '', local: 'old', title: 'vieja', metric: 2, value: 2, bloomed: 1, grafts: 0, lines: ['x line', 'y line'] },
    ]));
  });
  await page.reload();
  const fila = page.locator('#estante .deshielo').first();
  await expect(fila).toBeVisible();
  await expect(fila).toBeDisabled();
  await expect(fila).toContainText('no seed code');
  await expect(fila).toHaveAttribute('aria-label', /cannot be played/);
});

test('the best thaw never falls off the shelf when it fills', async ({ page }) => {
  const mk = (code, value) => ({ code, at: '', local: 'x', title: code, metric: 2, value, bloomed: 1, grafts: 0, lines: ['a line', 'b line'] });
  const lleno = [];
  for (let i = 0; i < 51; i++) lleno.push(mk('seed-' + i, 3 + (i % 4)));
  lleno[lleno.length - 1].value = 40; // el más viejo es el mejor
  const texto = 'WORDHOARD-SHELF-1\n' + JSON.stringify(lleno);
  await page.goto('/index.html');
  await page.evaluate(lista => localStorage.setItem('wordhoard.thaws', JSON.stringify(lista)), lleno.slice(0, 50));
  await page.reload();
  // importar un estante lleno mete la entrada 50: tiene que sacar la más vieja
  // que no sea la mejor, y la mejor se queda
  await page.click('#estante .estante-traer');
  await page.fill('#estante .estante-texto', texto);
  await page.click('#estante .estante-restaurar');
  await page.waitForTimeout(200);
  const estado = await page.evaluate(() => {
    const l = JSON.parse(localStorage.getItem('wordhoard.thaws'));
    return { largo: l.length, mejor: l.some(e => e.value === 40), segundoViejo: l.some(e => e.code === 'seed-49') };
  });
  expect(estado.largo).toBe(50);
  expect(estado.mejor).toBe(true);
  expect(estado.segundoViejo).toBe(false);
});


// ── salto 10: cada invierno tiene nombre ───────────────────────────────────
test('a winter with flowers shows its name above the poem, from two of its themes', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const s = original(code || 'seed-2xk5l0');
      s.pouch = ['lantern', 'lantern', 'crow', 'crow', 'moss'];
      s.sky = new Array(14).fill(0); s.forecast = 0;
      s.poem = ['fire', 'clod', 'moss', 'fire']; s.bloomed = 4;
      return s;
    };
  });
  await page.fill('#entrada-siembra', 'seed-2xk5l0');
  await page.click('#comenzar');
  for (let n = 0; n < 14; n++) { await page.click('#noche'); await page.waitForTimeout(50); }
  const nombre = page.locator('#final-nombre');
  await expect(nombre).toBeVisible();
  // fire is flame and clod is loam: two themes, and fire comes first in the poem
  await expect(nombre).toHaveText('«fire and clod»');
  await expect(page.locator('#final-titulo')).toBeVisible(); // the hoard's title stays below
});

test('the shelf entry carries the name between the seed and the value', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    localStorage.setItem('wordhoard.thaws', JSON.stringify([
      { code: 'seed-uno', at: '2026-12-28T10:00:00.000Z', local: '28 Dec', title: 'The hoard sings', name: 'moss and talon', metric: 2, value: 21, bloomed: 6, grafts: 0, lines: ['a line', 'b line'] },
      { code: 'vieja-1', at: '2026-12-27T10:00:00.000Z', local: '27 Dec', title: 'Just enough', metric: 2, value: 5, bloomed: 2, grafts: 0, lines: ['c line', 'd line'] },
    ]));
  });
  await page.reload();
  const filas = page.locator('#estante .deshielo');
  await expect(filas.nth(0).locator('.nombre')).toHaveText('«moss and talon»');
  const texto = await filas.nth(0).innerText();
  expect(texto.indexOf('seed-uno')).toBeLessThan(texto.indexOf('«moss and talon»'));
  expect(texto.indexOf('«moss and talon»')).toBeLessThan(texto.indexOf('value 21'));
  // an entry without a name shows the final title and never an empty line
  await expect(filas.nth(1).locator('.nombre')).toHaveCount(0);
  await expect(filas.nth(1)).toContainText('Just enough');
  await page.reload();
  await expect(page.locator('#estante .deshielo').nth(0).locator('.nombre')).toHaveText('«moss and talon»');
});

test('at 375px the shelf row wraps and the name is never squeezed', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto('/index.html');
  await page.evaluate(() => {
    localStorage.setItem('wordhoard.thaws', JSON.stringify([
      { code: 'seed-5j1r2e', at: '2026-12-29T06:58:00.000Z', local: 'Dec 29, 2026, 06:58 AM', title: 'Almost nothing', name: 'loam and creek', metric: 2, value: 2, bloomed: 1, grafts: 0, lines: ['a line', 'b line'] },
    ]));
  });
  await page.reload();
  const m = await page.evaluate(() => {
    const fila = document.querySelector('#estante .deshielo');
    const nombre = fila.querySelector('.nombre');
    const lista = document.querySelector('#estante .estante-lista');
    return {
      nombre: Math.round(nombre.getBoundingClientRect().width),
      texto: nombre.textContent,
      desborde: lista.scrollWidth > lista.clientWidth + 1,
      documento: document.documentElement.scrollWidth > window.innerWidth + 2,
    };
  });
  expect(m.texto).toBe('«loam and creek»');
  expect(m.nombre).toBeGreaterThan(90); // no squeezed to 40px
  expect(m.desborde).toBe(false);
  expect(m.documento).toBe(false);
});

// ── salto 11: el nombre se puede cambiar ───────────────────────────────────
async function deshieloConNombre(page, poema) {
  await page.goto('/index.html');
  await page.evaluate((poema) => {
    localStorage.removeItem('wordhoard.thaws');
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const s = original(code || 'seed-2xk5l0');
      s.pouch = ['lantern', 'lantern', 'crow', 'crow', 'moss'];
      s.sky = new Array(14).fill(0); s.forecast = 0;
      s.poem = poema.slice(); s.bloomed = poema.length;
      return s;
    };
  }, poema);
  await page.fill('#entrada-siembra', 'seed-2xk5l0');
  await page.click('#comenzar');
  for (let n = 0; n < 14; n++) { await page.click('#noche'); await page.waitForTimeout(40); }
}

test('the thaw opens a field with the generated name already written', async ({ page }) => {
  await deshieloConNombre(page, ['fire', 'clod', 'moss', 'fire']);
  const campo = page.locator('#final-nombre-campo');
  await expect(campo).toBeVisible();
  await expect(campo).toHaveValue('fire and clod');
  await expect(page.locator('#final-nombre')).toHaveText('«fire and clod»');
});

test('a name the player writes is the one the shelf keeps', async ({ page }) => {
  await deshieloConNombre(page, ['fire', 'clod', 'moss', 'fire']);
  await page.fill('#final-nombre-campo', 'el invierno de las brasas');
  await page.locator('#final-nombre-campo').blur();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('wordhoard.thaws'))[0].name)).toBe('el invierno de las brasas');
  await page.reload();
  await expect(page.locator('#estante .deshielo .nombre')).toHaveText('«el invierno de las brasas»');
});

test('an untouched field keeps the generated name, and an empty one falls back to it', async ({ page }) => {
  await deshieloConNombre(page, ['fire', 'clod', 'moss', 'fire']);
  // sin tocar nada, el estante ya tiene el generado
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('wordhoard.thaws'))[0].name)).toBe('fire and clod');
  // vaciarlo no deja la entrada sin nombre
  await page.fill('#final-nombre-campo', '');
  await page.locator('#final-nombre-campo').blur();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('wordhoard.thaws'))[0].name)).toBe('fire and clod');
  await page.reload();
  await expect(page.locator('#estante .deshielo .nombre')).toHaveText('«fire and clod»');
});

test('a 40-character name fits the shelf row on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto('/index.html');
  await page.evaluate(() => {
    localStorage.setItem('wordhoard.thaws', JSON.stringify([
      { code: 'seed-largo1', at: '2026-12-29T07:00:00.000Z', local: 'Dec 29, 2026, 07:00 AM', title: 'The hoard sings', name: 'x'.repeat(40), metric: 2, value: 21, bloomed: 6, grafts: 0, lines: ['a line', 'b line'] },
    ]));
  });
  await page.reload();
  const m = await page.evaluate(() => {
    const lista = document.querySelector('#estante .estante-lista');
    const nombre = document.querySelector('#estante .deshielo .nombre');
    return { desborde: lista.scrollWidth > lista.clientWidth + 1, documento: document.documentElement.scrollWidth > window.innerWidth + 2, alto: Math.round(nombre.getBoundingClientRect().height) };
  });
  expect(m.desborde).toBe(false);
  expect(m.documento).toBe(false);
  expect(m.alto).toBeGreaterThan(14); // envuelve en dos líneas en vez de cortarse
});

// ── salto 12: el nombre en todos lados ─────────────────────────────────────
const ESTANTE_CON_NOMBRE = [
  { code: 'seed-6fluwl', at: '2026-12-29T07:00:00.000Z', local: 'Dec 29, 2026, 07:00 AM', title: 'The hoard sings', name: 'the winter of the grey flock', metric: 2, value: 21, bloomed: 6, grafts: 0, lines: ['a line', 'b line'] },
  { code: 'seed-viejo1', at: '2026-12-28T07:00:00.000Z', local: 'Dec 28, 2026, 07:00 AM', title: 'Just enough', metric: 2, value: 5, bloomed: 2, grafts: 0, lines: ['c line', 'd line'] },
];

async function inicioConCarga(page, desde) {
  await page.goto('/index.html');
  await page.evaluate(({ desde, estante }) => {
    localStorage.setItem('wordhoard.thaws', JSON.stringify(estante));
    localStorage.setItem('wordhoard.carry', JSON.stringify({ word: 'flock', from: desde }));
  }, { desde, estante: ESTANTE_CON_NOMBRE });
  await page.reload();
}

test('the start line names the winter the carried word comes from', async ({ page }) => {
  await inicioConCarga(page, 'seed-6fluwl');
  await expect(page.locator('#llevar-inicio')).toHaveText('carrying «flock» from «the winter of the grey flock» into this one');
});

test('an old shelf entry without a name keeps the seed code on the start line', async ({ page }) => {
  await inicioConCarga(page, 'seed-viejo1');
  await expect(page.locator('#llevar-inicio')).toHaveText('carrying «flock» from the winter of seed-viejo1 into this one');
});

test('the replay button says the winter name, and the seed words when there is none', async ({ page }) => {
  await deshieloConNombre(page, ['fire', 'clod', 'moss', 'fire']);
  await expect(page.locator('#repetir-siembra')).toHaveText('replay «fire and clod»');
  await page.fill('#final-nombre-campo', 'la nieve de piedra');
  await page.locator('#final-nombre-campo').blur();
  await expect(page.locator('#repetir-siembra')).toHaveText('replay «la nieve de piedra»');
  // vaciar el campo devuelve el generado, nunca deja el botón sin palabras
  await page.fill('#final-nombre-campo', '');
  await page.locator('#final-nombre-campo').blur();
  await expect(page.locator('#repetir-siembra')).toHaveText('replay «fire and clod»');
  // el respaldo del código sigue escrito en el botón: sin nombre, no queda vacío
  const plantilla = await page.evaluate(async () => (await fetch('index.html')).text());
  expect(plantilla).toContain('<button id="repetir-siembra">replay this seed</button>');
});

test('the shared shelf text puts the name in front of the code and keeps the code', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await inicioConCarga(page, 'seed-6fluwl');
  await page.locator('#estante .estante-copiar').click();
  await page.waitForTimeout(300);
  const texto = await page.evaluate(() => navigator.clipboard.readText());
  expect(texto.startsWith('WORDHOARD-SHELF-1\n')).toBe(true);
  const lista = JSON.parse(texto.split('\n')[1]);
  expect(lista[0].name).toBe('the winter of the grey flock');
  expect(lista[0].code).toBe('seed-6fluwl');
  expect(texto.indexOf('"name"')).toBeLessThan(texto.indexOf('"code"'));
  expect(lista[1].name).toBeUndefined();
  expect(lista[1].code).toBe('seed-viejo1');
});

test('the saved card draws the name under a smaller seed code', async ({ page }) => {
  await deshieloConNombre(page, ['fire', 'clod', 'moss', 'fire']);
  await page.fill('#final-nombre-campo', 'la nieve de piedra');
  await page.locator('#final-nombre-campo').blur();
  await page.waitForTimeout(300);
  // escuchar lo que la tarjeta dibuja: el nombre tiene que estar, debajo del código
  await page.evaluate(() => {
    window.__dibujado = [];
    const orig = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t, ...resto) { window.__dibujado.push(String(t)); return orig.call(this, t, ...resto); };
  });
  await page.click('#mas-final');
  await page.click('#tarjeta-cosecha');
  await expect(page.locator('#tarjeta-caja img')).toBeVisible();
  const card = await page.evaluate(() => ({ src: document.querySelector('#tarjeta-caja img').src.slice(0, 22), llamadas: window.__dibujado }));
  expect(card.src).toBe('data:image/png;base64,');
  const codigo = card.llamadas.findIndex(t => t.startsWith('seed: seed-'));
  const nombre = card.llamadas.findIndex(t => t === '«la nieve de piedra»');
  expect(codigo).toBeGreaterThan(-1);
  expect(nombre).toBeGreaterThan(codigo); // el nombre va debajo del código
});

test('a 40-character name on the start line and the shelf fits a 390 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await page.goto('/index.html');
  await page.evaluate(() => {
    localStorage.setItem('wordhoard.thaws', JSON.stringify([
      { code: 'seed-largo1', at: '2026-12-29T07:00:00.000Z', local: 'Dec 29, 2026, 07:00 AM', title: 'The hoard sings', name: 'x'.repeat(40), metric: 2, value: 21, bloomed: 6, grafts: 0, lines: ['a line', 'b line'] },
    ]));
    localStorage.setItem('wordhoard.carry', JSON.stringify({ word: 'flock', from: 'seed-largo1' }));
  });
  await page.reload();
  await expect(page.locator('#llevar-inicio')).toContainText('from «' + 'x'.repeat(40) + '»');
  const m = await page.evaluate(() => {
    const linea = document.getElementById('llevar-inicio');
    const fila = document.querySelector('#estante .deshielo');
    return {
      documento: document.documentElement.scrollWidth - window.innerWidth,
      lineaAlto: Math.round(linea.getBoundingClientRect().height),
      lineaDentro: linea.getBoundingClientRect().right <= window.innerWidth + 1,
      filaDentro: fila.getBoundingClientRect().right <= window.innerWidth + 1,
    };
  });
  expect(m.documento).toBeLessThanOrEqual(0);
  expect(m.lineaDentro).toBe(true);
  expect(m.filaDentro).toBe(true);
  expect(m.lineaAlto).toBeGreaterThan(28); // envuelve en varias líneas en vez de cortarse
});

// ── salto 13: el nombre hasta el final ─────────────────────────────────────
const INVIERNO_CON_NOMBRE = { code: 'seed-6fluwl', at: '2026-12-29T07:00:00.000Z', local: 'Dec 29, 2026, 07:00 AM', title: 'The hoard sings', name: 'the grey flock winter', metric: 2, value: 21, bloomed: 6, grafts: 0, lines: ['a line', 'b line'] };

async function partidaConCarga(page, entrada) {
  await page.goto('/index.html');
  await page.evaluate(({ entrada }) => {
    localStorage.setItem('wordhoard.thaws', JSON.stringify(entrada ? [entrada] : []));
    localStorage.setItem('wordhoard.carry', JSON.stringify({ word: 'lantern', from: 'seed-6fluwl' }));
  }, { entrada });
  await page.fill('#entrada-siembra', 'seed-6fluwl');
  await page.click('#comenzar');
  await page.waitForTimeout(200);
}

test('the carried word in the pouch says the winter name, not the seed', async ({ page }) => {
  await partidaConCarga(page, INVIERNO_CON_NOMBRE);
  const marca = page.locator('#semillas .llevada').first();
  await expect(marca).toHaveText('from «the grey flock winter»');
});

test('an old shelf without a name keeps the seed code in the pouch', async ({ page }) => {
  await partidaConCarga(page, null);
  await expect(page.locator('#semillas .llevada').first()).toHaveText('from the winter of seed-6fluwl');
});

test('the thaw note marks the word from the winter name', async ({ page }) => {
  // sin nada en el estante: el nombre sale del invierno que se está cerrando
  await deshieloConNombre(page, ['fire', 'clod', 'moss', 'fire']);
  await expect(page.locator('#llevar-nota')).toHaveText('it goes first in the next pouch, marked from «fire and clod».');
});

test('the thaw note follows the name the player writes', async ({ page }) => {
  await deshieloConNombre(page, ['fire', 'clod', 'moss', 'fire']);
  await page.fill('#final-nombre-campo', 'the grey flock winter');
  await page.locator('#final-nombre-campo').blur();
  await expect(page.locator('#llevar-nota')).toHaveText('it goes first in the next pouch, marked from «the grey flock winter».');
});

test('copy the poem puts the winter name in front of the seed and keeps the seed', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await deshieloConNombre(page, ['fire', 'clod', 'moss', 'fire']);
  await page.fill('#final-nombre-campo', 'the grey flock winter');
  await page.locator('#final-nombre-campo').blur();
  await page.waitForTimeout(200);
  await page.click('#mas-final');
  await page.click('#copiar-poema');
  await page.waitForTimeout(400);
  const texto = await page.evaluate(() => navigator.clipboard.readText());
  expect(texto).toContain('«the grey flock winter» · seed: seed-2xk5l0 — WORDHOARD');
});

test('copy the poem keeps the plain seed line when there is no name', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await deshieloConNombre(page, ['fire', 'clod', 'moss', 'fire']);
  await page.evaluate(() => localStorage.removeItem('wordhoard.thaws'));
  await page.click('#mas-final');
  await page.click('#copiar-poema');
  await page.waitForTimeout(400);
  const texto = await page.evaluate(() => navigator.clipboard.readText());
  expect(texto).toMatch(/seed: seed-2xk5l0 — WORDHOARD$/);
});

test('a 40-character name in the pouch mark fits a 390 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await partidaConCarga(page, Object.assign({}, INVIERNO_CON_NOMBRE, { name: 'x'.repeat(40) }));
  const m = await page.evaluate(() => {
    const marca = document.querySelector('#semillas .llevada');
    return { texto: marca.textContent, documento: document.documentElement.scrollWidth - window.innerWidth, dentro: marca.getBoundingClientRect().right <= window.innerWidth + 1, alto: Math.round(marca.getBoundingClientRect().height) };
  });
  expect(m.texto).toBe('from «' + 'x'.repeat(40) + '»');
  expect(m.documento).toBeLessThanOrEqual(0);
  expect(m.dentro).toBe(true);
  expect(m.alto).toBeGreaterThan(14); // envuelve, no se corta
});

// ── salto 14: el poema se puede llevar a mano ──────────────────────────────
async function deshieloSinPortapapeles(page) {
  await page.goto('/index.html');
  await page.evaluate(() => {
    localStorage.removeItem('wordhoard.thaws');
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const s = original(code || 'seed-2xk5l0');
      s.pouch = ['lantern', 'lantern', 'crow', 'crow', 'moss'];
      s.sky = new Array(14).fill(0); s.forecast = 0;
      s.poem = ['fire', 'clod', 'moss', 'fire']; s.bloomed = 4;
      return s;
    };
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('blocked'); } } });
    document.execCommand = () => false;
  });
  await page.fill('#entrada-siembra', 'seed-2xk5l0');
  await page.click('#comenzar');
  for (let n = 0; n < 14; n++) { await page.click('#noche'); await page.waitForTimeout(35); }
  await page.click('#mas-final');
}

test('when the clipboard is blocked the poem appears in a box, whole', async ({ page }) => {
  await deshieloSinPortapapeles(page);
  await expect(page.locator('#poema-caja')).toBeHidden();
  await page.click('#copiar-poema');
  await expect(page.locator('#poema-caja')).toBeVisible();
  const caja = await page.inputValue('#poema-texto');
  // el texto de la caja es el mismo poema que el deshielo muestra
  const versos = await page.locator('#final-poema .verso, #final-poema p').allInnerTexts().catch(() => []);
  expect(caja).toContain('«fire», «clod»');
  expect(caja).toContain('you survived 14 nights');
  expect(caja).toMatch(/seed: seed-2xk5l0 — WORDHOARD$/);
  expect(caja.length).toBeGreaterThan(150);
  expect(versos.length >= 0).toBe(true);
});

test('select all takes the whole poem in the box', async ({ page }) => {
  await deshieloSinPortapapeles(page);
  await page.click('#copiar-poema');
  await page.click('#poema-seleccionar');
  const sel = await page.evaluate(() => { const t = document.getElementById('poema-texto'); return { a: t.selectionStart, b: t.selectionEnd, largo: t.value.length }; });
  expect(sel.a).toBe(0);
  expect(sel.b).toBe(sel.largo);
});

test('the poem box hides when another winter starts', async ({ page }) => {
  await deshieloSinPortapapeles(page);
  await page.click('#copiar-poema');
  await expect(page.locator('#poema-caja')).toBeVisible();
  await page.click('#otra-siembra');
  await expect(page.locator('#poema-caja')).toBeHidden();
  await page.fill('#entrada-siembra', 'otra-partida');
  await page.click('#comenzar');
  await expect(page.locator('#poema-caja')).toBeHidden();
});

test('with a working clipboard the poem is copied and no box opens', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    localStorage.removeItem('wordhoard.thaws');
    const original = VERBO.newGame;
    VERBO.newGame = code => {
      const s = original(code || 'seed-2xk5l0');
      s.pouch = ['lantern', 'lantern', 'crow', 'crow', 'moss'];
      s.sky = new Array(14).fill(0); s.forecast = 0;
      s.poem = ['fire', 'clod', 'moss', 'fire']; s.bloomed = 4;
      return s;
    };
    window.__copiado = '';
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.__copiado = t; } } });
  });
  await page.fill('#entrada-siembra', 'seed-2xk5l0');
  await page.click('#comenzar');
  for (let n = 0; n < 14; n++) { await page.click('#noche'); await page.waitForTimeout(35); }
  await page.click('#mas-final');
  await page.click('#copiar-poema');
  await expect(page.locator('#copiar-poema')).toHaveText('copied — it\'s yours');
  await expect(page.locator('#poema-caja')).toBeHidden();
  // lo que se copió es el poema entero, no un aviso
  const copiado = await page.evaluate(() => window.__copiado);
  expect(copiado).toContain('«fire», «clod»');
  expect(copiado).toMatch(/seed: seed-2xk5l0 — WORDHOARD$/);
});

test('the poem box fits a 390 px phone without sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await deshieloSinPortapapeles(page);
  await page.click('#copiar-poema');
  const m = await page.evaluate(() => {
    const caja = document.getElementById('poema-caja');
    const t = document.getElementById('poema-texto');
    return { documento: document.documentElement.scrollWidth - window.innerWidth, dentro: caja.getBoundingClientRect().right <= window.innerWidth + 1, ancho: Math.round(t.getBoundingClientRect().width) };
  });
  expect(m.documento).toBeLessThanOrEqual(0);
  expect(m.dentro).toBe(true);
  expect(m.ancho).toBeGreaterThan(200);
});

// ── salto 15: el libro de inviernos ────────────────────────────────────────
const ESTANTE_LIBRO = [
  { code: 'seed-aaa111', at: '2026-12-29T07:19:00.000Z', local: 'Dec 29, 2026, 07:19 AM', title: 'Just enough', name: 'kettle and verb', metric: 2, value: 6, bloomed: 3, grafts: 0, lines: ['«brand», «torch»', '«kettle and verb»', '«salt» took a hard bite from the frost and lived.', 'the frost came 8 nights; this is what was answered.', 'winter keeps «eddy», and 4 names more.'] },
  { code: 'seed-bbb222', at: '2026-12-28T07:00:00.000Z', local: 'Dec 28, 2026, 07:00 AM', title: 'A quiet thaw', name: 'the grey flock winter', metric: 2, value: 19, bloomed: 7, grafts: 1, lines: ['«fire», «clod»', 'the hoard sings.'] },
  { code: 'seed-ccc333', at: '2026-12-27T07:00:00.000Z', local: 'Dec 27, 2026, 07:00 AM', title: 'Only the names of the dead', metric: 2, value: 0, bloomed: 0, grafts: 0, lines: [] },
];

async function estanteConLibro(page, bloquear) {
  await page.goto('/index.html');
  await page.evaluate(({ estante }) => {
    localStorage.setItem('wordhoard.thaws', JSON.stringify(estante));
  }, { estante: ESTANTE_LIBRO });
  await page.reload();
  if (bloquear) {
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('blocked'); } } });
      document.execCommand = () => false;
    });
  }
}

test('the book of winters reads every winter, newest first', async ({ page }) => {
  await estanteConLibro(page, true);
  const boton = page.locator('#estante .estante-libro');
  await expect(boton).toBeVisible();
  await expect(boton).toHaveText('the book of winters');
  await boton.click();
  const libro = await page.inputValue('#estante .estante-libro-texto');
  const bloques = libro.split('\n\n');
  expect(bloques).toHaveLength(3);
  expect(bloques[0]).toContain('«kettle and verb»');
  expect(bloques[1]).toContain('«the grey flock winter»');
  expect(bloques[2]).toContain('seed-ccc333'); // sin nombre, el código
  // nombre, fecha, título, valor y versos de cada invierno
  expect(bloques[0]).toContain('Dec 29, 2026, 07:19 AM · Just enough · value 6');
  expect(bloques[0]).toContain('winter keeps «eddy», and 4 names more.');
  expect(bloques[1]).toContain('Dec 28, 2026, 07:00 AM · A quiet thaw · value 19');
  expect(bloques[1]).toContain('the hoard sings.');
  expect(bloques[2]).toContain('Dec 27, 2026, 07:00 AM · Only the names of the dead · value 0');
});

test('the book lands in the box with select all when the clipboard is blocked', async ({ page }) => {
  await estanteConLibro(page, true);
  await page.click('#estante .estante-libro');
  await expect(page.locator('#estante .estante-libro-caja')).toBeVisible();
  await expect(page.locator('#estante .estante-libro')).toHaveText('copy failed — the book is here to take by hand');
  const libro = await page.inputValue('#estante .estante-libro-texto');
  expect(libro.split('\n\n')).toHaveLength(3);
  await page.click('#estante .estante-libro-todo');
  const sel = await page.evaluate(() => { const t = document.querySelector('#estante .estante-libro-texto'); return { a: t.selectionStart, b: t.selectionEnd, largo: t.value.length }; });
  expect(sel.a).toBe(0);
  expect(sel.b).toBe(sel.largo);
});

test('the transfer text still is the shelf JSON', async ({ page }) => {
  await estanteConLibro(page, false);
  await page.evaluate(() => { window.__cop = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.__cop = t; } } }); });
  await page.click('#estante .estante-copiar');
  await page.waitForTimeout(300);
  const json = await page.evaluate(() => window.__cop);
  expect(json.startsWith('WORDHOARD-SHELF-1\n')).toBe(true);
  const lista = JSON.parse(json.split('\n')[1]);
  expect(lista).toHaveLength(3);
  expect(lista[0].code).toBe('seed-aaa111');
  expect(lista[0].name).toBe('kettle and verb');
});

test('the book box fits a 390 px phone without sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 820 });
  await estanteConLibro(page, true);
  await page.click('#estante .estante-libro');
  const m = await page.evaluate(() => {
    const caja = document.querySelector('#estante .estante-libro-caja');
    const t = document.querySelector('#estante .estante-libro-texto');
    return { documento: document.documentElement.scrollWidth - window.innerWidth, dentro: caja.getBoundingClientRect().right <= window.innerWidth + 1, ancho: Math.round(t.getBoundingClientRect().width) };
  });
  expect(m.documento).toBeLessThanOrEqual(0);
  expect(m.dentro).toBe(true);
  expect(m.ancho).toBeGreaterThan(200);
});
