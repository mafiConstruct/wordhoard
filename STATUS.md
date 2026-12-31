# STATUS

Last updated: 2026-12-31.

## State: alive — published, with work in progress on a branch

WORDHOARD is a free browser game, published and playable at https://maficonstruct.itch.io/wordhoard. Build 88 was
declared final on 2026-11-24, but the game kept growing through December: the poem strip, the themes, the shelf of past
thaws, the value rule (distinct words), cut, undo, and the thaw that reads the poem aloud. The build published on
2026-12-31 serves from embed 22147003.

**Where the work is:** the game keeps moving in `main`. Salto 3 (two words per verse, value = distinct + 2·born +
2·closed verses) is already merged, and so are the salvos after it, up to salto 15 ("el libro de inviernos") and
salto 14 ("el poema a mano"). **What is published is up to date with the game code in `main`:** the page served by the
embed carries the markers salto 15 added (`estante-libro-caja`, `estante-libro-texto`, `the book of winters`), with the same
counts as the repo's `index.html`.

**QA, 2026-12-31:** `node test.js` → 312 checks, ALL OK. Played at 375 and 1280 px with no console errors and no
horizontal scroll; planting spends an action and the poem strip updates. Findings and history live in the studio QA log
(`estudio/qa.md`).

Bug reports are still welcome as GitHub issues or itch comments.

## Where it lives

- Play on itch.io: https://maficonstruct.itch.io/wordhoard
- Source (this repo): https://github.com/mafiConstruct/wordhoard
- Code license: MIT (see `LICENSE`).

## What shipped in the final state

- Clearer ending: the poem reads back every harvested word, with a line that frames the run.
- Onboarding fixes: the guide line always names the next move, and the beds that can be acted on glow.
- Graft controls stay in place during comparison (build 86), after a player reported the graft button jumping out of view.
- A 21-second trailer and new screenshots on the itch page.
- UI regression tests (Playwright) and a simulation test (`node test.js`).

## Known limits

- Early feedback said the game is mostly text and has little visual feedback. Later builds added visuals and help text, but it is still a text-first game.

## Source of truth

This file describes the repo. The itch page text is in `docs/itch-page.md`. Decision history is in `DECISIONS.md`.
