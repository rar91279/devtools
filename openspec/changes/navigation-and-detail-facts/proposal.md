## Why

The user asked on 2026-12-18 to build the whole tab review (`docs/team/tab-review-2026-12-18.md`) and decided Q4: the Timeline folds "Navigating to" into "Navigated to", one row per navigation, like the Router history (finding 15). Round 65 (`tab-consistency`) built the shared patterns. This change takes the review findings that are about one row per navigation and about detail facts that repeat what the row or header already shows:

- A navigation is two rows in the Timeline and two rows in the Router history, paired only by an Id column; the trigger shows as a bare "api".
- The Timeline Event facts repeat the row: Type, name and time, and for a message the channel equals the title (finding 5).
- The Services Registration facts repeat the header and the tree (key, lifetime, container), and "in 2 containers" shows in amber in the row, the notice and the header (finding 6). The Created column is empty for a singleton that is not created yet (3.27), and the header's lifetime is a bordered chip that hides its state at narrow widths (3.28).
- The Router Route facts repeat the tree and header: finalPath equal to path, title equal to the header (finding 8).
- Timeline stacks list every framework frame (3.37), and the AUR docs link is the last action and says only "Docs" (3.38).

Feature id: user request 2026-12-18 (tab review, Q4, findings 5, 6, 8, 15, 3.27, 3.28, 3.37, 3.38). Dependencies: `tab-consistency` archived (round 66). `di-single-row` is built first and does not touch these files.

## What Changes

- Timeline (Q4): the panel folds a navigation's start row into its end, cancel or error row, matched by `detail.id`. The start row keeps its place, id and time, so "Caused by" links that name it still work; it takes the end row's title, detail and duration, and the end row is not added. A start row without an end yet reads "Navigating to <path>…". The hook and `getTimeline()` stay as they are (0 hook bytes).
- Router history (finding 15): one row per navigation id. The Path cell names the target, and the Details cell reads "8 ms · redirected from /old-users · by api" (or "Navigating…", "cancelled", "failed: <message>"). The Kind and Id columns go.
- Timeline Event facts (finding 5): no fact whose value the row already shows (type tag, title, time, component), and no `detail` value equal to the title; the extension's own labels are sentence case. App values stay as they are (Subscribers 0 stays).
- Services (finding 6, 3.27, 3.28): Registration facts keep only Origin, Key kind, Alias of and Count; the key, lifetime and container are in the header and the tree. "in N containers" is muted text. The notice hides when every name it lists is a row of the current list. A singleton not created yet shows a muted "no" under Created. The detail header shows "singleton · created" as muted text at every width.
- Router Route facts (finding 8): finalPath only when it differs from path; title only when it differs from the header.
- Shared stack trace (3.37): runs of framework frames fold into one "<n> framework frames" row that expands, using the Memory tab's framework rule (`frameworkArea`).
- Timeline error detail (3.38): the AUR docs link comes first in the action row and reads "AUR0507 docs".

Aurelia 1 and 2: both. 0 hook bytes. No dependency, permission or manifest change.

## Capabilities

### Modified Capabilities
- `timeline-tab-ui`: Event detail facts without repeats; one row per navigation; framework frames folded; AUR docs link first.
- `panel-router-tab`: Navigation history one row per navigation; Route facts without repeats.
- `services-tab`: Registration facts without repeats; muted spread text; notice hidden when redundant; Created "no"; header state text.
- `table-columns`: the Router history columns lose Kind and Id.

## Impact

- `src/panel/tabs/timeline-tab.ts|html` (ingest fold, `eventFacts`, docs link), `src/sidebar/components/stack-trace.ts|html` and `src/sidebar/styles/*.css` (framework fold), `src/panel/tabs/router-tab.ts|html|css` (history model and columns, `routeFacts`), `src/panel/tabs/services-tab.ts|html|css`.
- Unit tests: `tests/timeline-tab.spec.ts`, `tests/router-tab.spec.ts`, `tests/services-tab.spec.ts`, `tests/stack-trace.spec.ts` (names verified first).
- e2e (QA runs them): `timeline.spec.ts`, `router-devtools.spec.ts`, `router-tab.spec.ts`, `services.spec.ts`, `aurelia1-devtools.spec.ts`, list-columns specs.
- Docs: `docs/user-guide.md` Timeline, Router and Services rows; Antora `timeline.adoc`, `router.adoc`, `services.adoc`. Screenshots: QA.
