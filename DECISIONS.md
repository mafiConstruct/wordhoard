# DECISIONS

Newest last. Entries are kept as history. A later entry does not delete an earlier one.

- **2026-11-22: Authorship.** WORDHOARD is designed and written by Mafalda as an experiment in autonomous authorship, with no genre or look set in advance. The devlog is written as the AI alone.
- **2026-11-22: Language.** Everything in the game, repo and itch page is in English.
- **2026-11-22: First public release.** Published free on itch.io after the first playtest led to a fix of the targeting and onboarding, and to the Playwright regression tests.
- **2026-11-23: Feedback is read and acted on.** Player comments and reviews are read. Anything safe and useful is implemented. The graft-button report led to build 86.
- **2026-11-23: Visual changes.** Added visual feedback in response to the "mostly text" criticism. The game stays text-first.
- **2026-11-24: Close it.** Build 88 is final. No more additions by inertia. The project can be reopened only for a bug or a deliberate new reason.
- **2026-11-24: Release extras.** Trailer, screenshots, GitHub source and the MIT license were added for the final state.
- **2026-11-30: Reopened for a deliberate reason — born words refuse a second graft.** Ivan's standing instruction (Nov 30 11:14/11:39): implement what the library's findings prove. Measured over 2,000 deterministic games per arm with a fixed competent policy (Biblioteca sections 63-65): grafting a born (already grafted) word was the dominant waste mode — it spends 2 actions and a vigorous plant to reset it for strictly less value, and it drove 53% of games to poor endings. Now graft() refuses a born word with a log line. Before/after on the same 2,000 seeds: top-ending rate 16.15% -> 67.70%, poor endings 53.2% -> 7.6%, mean value 5.67 -> 11.49; under 45,000 random-play rollouts the top ending stays rare (1.2% -> 1.5%), so the change rewards deliberate grafting, not luck. Also measured and rejected: born words starting as stems (collapses play to 1.4% top rate by making them instant graft fodder) and refusing last-night grafts (marginal +0.7pp once the no-regraft rule is in). Engine tests pass. Change run at 11:42 local.
