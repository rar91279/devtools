## Context

Checked against HEAD `808a06be` during round 66 planning:

- `profiler-waterfall.html:37`: `wf-name` holds only `item.name`; `shared/profile.ts:57-70` `rowName`: compile "template compiled", render "rendered" without the component.
- `profiler-tab.ts:372-376` `statusMatch` calls `spansMatching(this.currentSpans, filter)`; `profiler-waterfall.ts:98` calls it again for its rows. Neither is cached.
- `memory-tab.html:47,52`: `NOT_ISOLATED` and `CREATIONS_NOTE` paragraphs on every visit; `memory-tab.ts:25,30` row labels "Components on the page", "DOM nodes in the app". Unchanged rows are already muted (3.54 closed in round 65).
- `leak-check.ts`: "removed <n> s ago" in the leak line.
- `resources-tab.html:76`: the permanent "Counts cover…" note; "local to <component>" badge (`resources-tab.ts`); a separate "Show in Services" button.
- `router-tab.ts`: "Could not test"; hook rows show the count and a compact Sources `nav-action` always.
- `messaging-tab.html:60`: column "Delivered"; `messaging-tab.ts:112` `(class)`; `:806` group label "Channels"; subscriber rows already carry `listener.ownerName` (`:918`).
- `settings-page.html`: groups General, Components tree, Editor; the Keyboard shortcuts link after them.
- `panel-app.ts:43-55`: every tab title ends with "(Alt+[ / Alt+] to switch tabs)"; the Timeline title says "event bus messages".
- `e2e/tests/failed-activation-row-devtools.spec.ts`: QA saw 1 miss in 25 panels on Aurelia 2 (0 of 100 on the base).

Hook: 0 bytes. Every fact is already in the panel.

## Decisions

### D1 Profiler (7, 3.41, 3.44, 3.45, 3.47, 3.48)

- Waterfall rows: `<span class="wf-ms">` with `formatMs(duration(span))` at the end of `wf-name`, `--text-muted`, tabular numbers; the name ellipsizes before it. The row `aria-label` already holds the duration (verify first 1).
- `rowName`: compile "<name> template compiled", render "<name> rendered" when the span has a name. One function, so the detail line, the Timeline "Show in Profiler" target and the ranked list follow.
- Activity list: the shared `split-pane` (`storage-key="profiler-activities"`), as Timeline does.
- Compare: rows whose change is 0 fold into one muted row "<n> unchanged" at the end; no "Slow interactions" row; Step shows the step without the component name (the Component column has it).
- Detail prose (`.profiler-detail` lines that are sentences) uses `--font-ui`; code-like values stay monospace.
- Interaction rows: "<type> on <target>" only (no handler or timing in the label).
- Router-hook colour: its own token in `tokens.css`, light and dark, at least 3:1 against the navigation colour and the background (check with the dataviz validator in `docs/team` if one exists, else contrast ratio by hand).
- `statusMatch` leftover: `spansMatching` keeps a one-entry cache (last `spans` array identity and filter text → result) in `shared/profile.ts`; both callers get one pass per change. Shortest change, no new state in the tabs.

### D2 Memory (11, 3.51, 3.52, 3.55, 3.56)

- `CREATIONS_NOTE` shows only as the creations empty state (no recording yet); `NOT_ISOLATED` becomes the title of the "Page memory" row and of its "–" cell.
- The Memory toolbar is not rendered while the leak check view is open; Back returns it.
- Leak line: "<component> ×<n>" only; the removal time goes.
- Creation flame: no creator line when the creator is the selected frame; a cell narrower than the label's minimum (verify first 3) has no text and keeps its title.
- Row labels: "Components", "Views", "Bindings", "Message subscribers", "Signal subscribers", "DOM nodes", "Window and document listeners".

### D3 Resources (3.30, 3.31, 3.33, 3.34)

- The Used in note moves to the section header title.
- Used in entries: "<component> · <n> rendered".
- Registered in: the container name is the link to Services (Aurelia 2; Aurelia 1 stays text as today); no separate button.
- Row badge "local", title "local to <component>"; the accessible name keeps "local to <component>".

### D4 Router (3.57, 3.58)

- Hook rows: the count in `--text-muted`; the compact Sources `nav-action` is visible on row hover and `:focus-within` only (it stays in the tab order; opacity, not `display`).
- "Could not test" → "Could not check" in the Check match result and its title.

### D5 Messaging (3.65-3.69)

- Received by: each subscriber row names its owner component as a link (Select in Components) when `ownerName` and an owner id exist, and has the Sources `nav-action` for its site (verify first 4 for the owner id).
- Messages column "Received by" (id stays `delivered` for saved widths); 0 in `--warn` text without "⚠".
- Previews and rows drop the class name and "(class)"; the Message types group says what they are.
- Subscribers: the Kind column is hidden when no row has a kind; on first show of Subscribers the first row is selected.
- Group label "Channels in <container label>" (the title keeps "Root container only" where it applies).

### D6 Settings (3.73-3.76)

- Groups in order: Components (Follow Elements selection, Highlight on hover, the tree hide options), Recording (Track updates, Outline updates, Timeline buffer, Record origins), Privacy (Hide values), Editor; the About line last. No setting added or removed. Verify first 5 maps every current control.
- "Show hidden (cached) components" sits in Components after the Hide list, not inside it.
- The Keyboard shortcuts link moves above the groups. The element picker button is hidden while Settings is open (verify first 5 for where it lives).
- Palette toggles use the setting's label: "Turn on Track updates", "Turn off Highlight on hover".

### D7 Tab bar and palette (3.77, 3.78, 3.80)

- Tab titles end after the description; the tab list title becomes "Previous / next tab: Alt+[ / Alt+]. Commands: Ctrl+K".
- Timeline title: "Timeline: DOM events, messages, navigations, errors and warnings over time".
- Palette entries with a shortcut show it in the entry's detail slot as `<kbd>` (from `src/shared/shortcuts.ts`).

### D8 Leftovers

- `failed-activation-row-devtools` race: time box 30 minutes of reading, no Playwright run (Developers never run e2e). Read the spec and the error badge path (`getErrorCounts` pull on attach plus pushed `error` events, `component-tree-ui` "Error badge counts"); if a gap between the pull and the push subscription is found, fix it with its failing unit test; otherwise record "no race found by reading" and leave it to QA's repeat runs.
- e2e (written, QA runs): Messaging Preserve log across a reload on both fixtures; Store toolbar order on a non-current row.

## Verify first

1. Profiler: the waterfall row `aria-label` text and the `wf-name` width rules; where `rowName` is used (`grep -rn rowName src`).
2. `TableColumns` and saved widths for any column renamed here (Messaging `delivered`).
3. Creation flame: the minimum cell width that fits a label today.
4. Messaging: whether a subscriber's owner has an id the panel can select (Aurelia 1 and 2); if not, the owner is plain text and the backlog gets the rest (no hook bytes in this round).
5. Settings: every control on the page and the element picker's location, both surfaces (panel, Elements pane).
6. `grep -rn "switch tabs\|event bus messages\|Could not test\|Delivered\|(class)\|local to\|Show in Services\|Counts cover\|on the page\|in the app\|removed .* ago" tests e2e docs` for every string this change moves.

## Verified

1. Profiler: the waterfall row `aria-label` is "<name>, <ms> ms" and stays; the visible duration is a separate muted `wf-ms` span after an ellipsizing `wf-label`. `rowName` feeds the waterfall, the detail line and the Ranked list, so naming compile and render rows there covers all three. `spanFilter` is already identity-stable (computed getter caching), so a one-entry cache in `spansMatching` (keyed by the spans array and the test) is enough for one pass. Interaction rows show "<type> on <target>" plus the muted duration, like the waterfall. All detail lines use the UI font.
2. Messaging: the column keeps the id `delivered`; only the label is now "Received by", so saved widths and hidden state stay.
3. Creation flame: a label needs about 32 px; cells are a size container and `@container (max-width: 31.98px)` hides the label (the title keeps the name).
4. Messaging: delivered message listeners carry no owner id or name; only signal subscribers do. Owner link and Sources for Received by rows need hook bytes, so that part of 3.65 is in the backlog and its requirement was dropped from this change.
5. Settings: every control moved, none added or removed. The picker sits in the panel header (`panel-app.html`) and the Elements pane toolbar (`sidebar-app.html`); both hide it while Settings is open.
6. Strings: the moved strings were updated in tests, e2e, `docs/user-guide.md`, the Antora pages and the main specs ("Components tree" group, "Hover highlight" palette label, "(class)", "Delivered", "Could not test", "removed … ago", "Slow interactions" compare row, tab title suffixes).

Also found: the Hooks section count already uses `--text-faint`. The leak line without a full garbage collection keeps "still in memory <n> s after removal", its only evidence. Router-hook vs navigation colour: two mid-tones cannot reach 3:1 against each other and 4.5:1 against the background, so the router hook took its own hue (orange #c5531b light, #ff9e57 dark; 4.54 and 7.88 against the background).

D8 (failed-activation race), by reading: found one gap. `pullErrorCounts` (attach time) replaced `errorCounts` with the page's answer; an error pushed while that read was in flight was lost when the older answer arrived, so a failed activation right after the panel opened could miss its badge. Fixed in `f463a3b0`: the pull keeps the larger count per component (unit test in `components-tab-updates.spec.ts`). The row itself already comes from `onErrors` triggering a tree read when the component is unknown.

## Risks / Trade-offs

- [Tab titles lose the Alt shortcut] → the tab list title and the Keyboard shortcuts view keep it; the palette shows shortcuts.
- [Settings regroup moves controls users know] → same labels, same order inside each group where possible; no setting changes value.
- [One-entry cache in `spansMatching`] → keyed by array identity, so a new profile or filter recomputes; the cache holds one result.
