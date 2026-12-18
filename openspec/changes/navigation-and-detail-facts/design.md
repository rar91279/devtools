## Context

Checked against HEAD `808a06be` (round 66 planning):

- `src/hook/timeline.ts:86-92`: the hook writes one Timeline row per router event: "Navigating to <path>" at `navigation-start`, "Navigated to <path>", "Navigation to <path> cancelled" or "… failed: <error>" at the end; each with `detail.id`. Aurelia 1 (`src/hook/v1-timeline.ts:96`) sets `detail.id` too. `router-inspection` "One Timeline row per router event" pins two rows in `getTimeline()`.
- Navigation rows are a cause layer (`CAUSE_LAYERS`, `timeline.ts:73`): updates during a navigation name the start row as their cause.
- `src/panel/tabs/timeline-tab.ts:443-459` `eventFacts`: always adds Type, name (`row.title`) and time, then every `detail` key.
- `src/panel/tabs/timeline-tab.ts:125` `TRIGGER_WORDS` (`api` → "link or code", `popstate`/`hashchange` → "back or forward").
- `src/panel/tabs/router-tab.ts:787-808`: History pushes one item per channel (`start`, `end`, `cancel`, `error`, `page load`), paired by `id`; columns `time`, `id`, `kind`, `path`, `extra` (`router-tab.ts:504-510`).
- `src/panel/tabs/router-tab.ts:372-376` `routeFacts`: path, finalPath, component and title whenever set.
- `src/panel/tabs/services-tab.ts:465-468` `registrationFacts`: Key, Lifetime, Origin, Container, Alias of, Count. `services-tab.css:145` `.services-spread` uses `--warn`. `duplicateNotices` (`services-tab.ts:315`) shows whatever the list shows. `services-tab.html:90` `.services-lifetime-chip`, `services-tab.css:184` hides `.services-summary` at narrow widths.
- `src/sidebar/components/stack-trace.*`: lists every frame except the extension's; `src/shared/stack.ts:37` `frameworkArea(url)` is the Memory tab's framework rule.
- `timeline-tab.html:145`: the Docs link is the last action and reads "Docs".

Hook: `build/hook.js` about 249,144 of 249,800 bytes. This change adds 0 hook bytes.

## Goals / Non-Goals

Goals: one row per navigation in the Timeline and the Router history; detail facts that add to the row instead of repeating it; stacks that start with app frames.

Non-Goals: changing the hook's Timeline buffer, `getTimeline()` or the Timeline export format; the Profiler navigation spans; the performance track.

## Decisions

### D1 Timeline fold in the panel (Q4)

The fold happens where rows enter the Timeline tab's list (pull and push go through one ingest path; verify first 1). For a `navigation` row with `detail.id` that is not a start row: if a start row with the same `detail.id` is in the list, the start row takes the end row's `title`, `detail`, `payload` and `duration` (its `t`, `id` and position stay), and the end row is not added; the end row's id is kept in a `Map<endId, startId>` so a cause naming the end row resolves to the folded row. A start row without its end reads "Navigating to <path>…" (the hook's title plus "…"). An end row whose start is not in the list (dropped by the buffer cap, recorded before Clear) is added as it is.

Why in the panel: 0 hook bytes, the cause links keep the start row's id, and `getTimeline()` and saved files keep the raw rows. A loaded file folds the same way, because it goes through the same ingest path.

Alternative rejected: drop the start row in the hook and write one row at the end. It costs hook bytes, loses the row while a navigation runs, and breaks the cause links of updates during the navigation.

### D2 Router history fold (finding 15)

`HistoryItem` is keyed by navigation id. A `start` creates the item; `end`, `cancel` or `error` with the same id updates it in place (a new object in the same array slot, so the virtual list re-renders that row only). Details: running "Navigating…"; ended "<n> ms", then "redirected from <path>" and "by <trigger word>" (the `TRIGGER_WORDS`, moved to `src/shared/` and used by both tabs), joined by " · "; cancelled "cancelled"; failed "failed: <message>". A `page load` row stays its own row with "page load" first in Details. `isError` and `isCancel` keep their classes. `showNavigation({ id })` finds the one item. The tab count is the number of navigations.

Columns: `time`, `path`, `extra` (label "Details"). Saved widths with `id` or `kind` are ignored by `TableColumns` (verify first 3).

### D3 Event facts without repeats (finding 5)

A fact is left out when its value equals text the row shows: the type tag, `row.title`, the time and the component cell. `detail` values equal to `row.title` (a message's `channel`, an error's `error` when it is the title) are left out. Labels of the extension's own keys are sentence case ("Target", "Handler", "Channel"); keys and values from the app (payload, event properties the page set) stay as they are. Subscribers stays, also at 0 (round 65 fix `c76348b7`).

### D4 Services (finding 6, 3.27, 3.28)

- Registration facts: Origin ("Aurelia" for framework rows), Key kind (with ", minified" when minified), Alias of, Count. Key, Lifetime and Container go: the header names the key and the lifetime, and the tree names the container.
- `.services-spread` uses `--text-muted`; the accessible name keeps "also registered in …".
- `duplicateNotices` leaves out a notice whose every listed name (the first three and the rest) is a row of the current filtered list of the selected container; the notice is a way to reach rows you cannot see.
- Created column: "yes" for a created singleton as today; a muted "no" for a singleton not created yet; other lifetimes stay blank.
- Detail header: lifetime and state as one muted text "singleton · created" (no border), shown at every width; it ellipsizes at narrow widths.

### D5 Route facts (finding 8)

`finalPath` only when it differs from `path`; `title` only when it differs from the header's name. Empty Params, Query and Data are already hidden (round 65).

### D6 Framework frames (3.37)

The shared stack trace folds each run of two or more consecutive frames whose URL has a `frameworkArea` into one row "<n> framework frames" (a `button` with `aria-expanded`, collapsed by default); one framework frame stays a plain frame. It applies in the Timeline, Store "Dispatched from" and Messaging "Published from". Extension frames are still left out.

### D7 AUR docs link (3.38)

The docs link moves to the start of the action row and reads "<code> docs" ("AUR0507 docs") when the row has a code, else "Docs". It stays an `<a>` with `data-icon="go-to"` to an Aurelia docs host only.

## Verify first (before the first test)

1. Where Timeline rows enter the list (push handler, initial pull, Load file) and whether one function can do the fold for all three; how `cause.rowId` is resolved (`causeRowPresent`, "Caused by" link) so the end-id map plugs in.
2. On the v1 fixture, whether a cancelled or redirected navigation sends start and end with the same `detail.id`, and what `page load` rows carry.
3. `TableColumns` with a saved value that names a removed column id (`router-history` with `id` or `kind`): ignored, or does it break the menu.
4. Which Timeline row cells show the type tag and the component, per layer, so D3 drops exactly those.
5. `frameworkArea` on the fixture stacks of Store and Messaging (Vite dev URLs `/node_modules/.vite/deps/…`, Aurelia 1 bundles), so a fold does not hide the app's own frames.
6. `grep -rn "history-id\|history-kind\|Navigating to\|services-lifetime-chip\|services-spread\|timeline-docs" tests e2e`: every selector this change moves.

## Verified

Recorded by the Developer against the code (no Playwright run, per the round 66 testing rule).

1. Rows enter the list in two places: `append` (stream push and `pull` both call it) and `loadFile`. One module function `toItems(rows, kept, folded)` folds for both; the end-id map is a `Map<endId, startId>` per list (live, and one per loaded file), read by `causeRowPresent` and `revealRow` (so "Caused by", `showRow` from other tabs and the Profiler all resolve an end id). A fold that replaces a kept item reassigns `items` once, because an index write is not observed. Saved files now hold the folded row (start id and time, end title and detail); `getTimeline()` is unchanged.
2. Code reading only (fixture not run): Aurelia 1 `idOf(instruction)` in `src/hook/router-v1.ts` keys the id on the instruction object, and `processing`, `success`, `canceled` and `error` are published with the same instruction (a redirect's success too, per the comment there), so start and end share `detail.id`. `page load` rows carry `instructions`, `trigger: 'page load'` and `redirectedFrom`, no id, so they never fold. QA: confirm on the v1 fixture with About, User 1 and Back.
3. `parseColumnPrefs` keeps only widths and hidden ids that are columns of the table, so a saved `router-history` value with `id` or `kind` loads and drops them.
4. The row shows the type tag (`.timeline-tag`), the title, the time and the component cell for every layer; `eventFacts` drops exactly those (Type, name, time) and every detail value equal to `row.title`. Plugin rows keep their keys as written.
5. `frameworkArea` names an area only for `@aurelia/<pkg>`, `aurelia-<pkg>` and linked package paths; it returns null for Vite's pre-bundled `/node_modules/.vite/deps/aurelia.js` and `@aurelia_router.js`, so it would fold nothing on the v2 fixture. The fold uses `FRAMEWORK_URL` instead, the rule the Memory tab's creation flame uses to mark a frame as framework (Aurelia packages, `node_modules`, `jspm_packages`). The v1 fixture bundles aurelia-store with the app, so its frames are not folded and no app frame is hidden.
6. Selectors moved: `.history-id` (`router-tab.spec.ts` unit, `timeline-store-links-devtools`), `.history-kind` (`table-columns-devtools`), `.services-lifetime-chip` and `.services-summary` (`services.spec.ts`), `.services-spread` (kept, now muted), "Navigating to" in `aurelia1-devtools`, `reload-and-record-devtools`, `router-tab.spec.ts` and `timeline-navigation-devtools` (the hook-level `router-hook.spec.ts` and `hook-timeline.spec.ts` keep both rows). `timeline-docs` keeps its class.

## Risks / Trade-offs

- [An end row arrives before its start, or the start was cut by the buffer cap] → the end row is added on its own; no fold, nothing lost.
- [A filter matches the end title but not the start title] → after the fold the row has the end title; the filter applies to the folded row.
- [Saved Timeline files hold raw rows] → they fold when loaded, through the same ingest path.
- [Muted spread text is easy to miss] → it is a hint; the notice and the accessible name keep the fact, and the notice still shows when the names are not in view.
