## Why

The user asked on 2026-12-18 to build the whole tab review (`docs/team/tab-review-2026-12-18.md`). After `tab-consistency` (round 65), `navigation-and-detail-facts` and `tab-review-top`, these findings are left, each checked against HEAD `808a06be`:

- Top 7: Profiler waterfall rows show no duration, and "rendered" and "template compiled" do not name the component.
- Top 11: two Memory explanation paragraphs show on every visit.
- Profiler 3.41, 3.44, 3.45, 3.47, 3.48; Memory 3.51, 3.52, 3.55, 3.56; Resources 3.30, 3.31, 3.33, 3.34; Router 3.57, 3.58; Messaging 3.65-3.69; Settings 3.73-3.76; tab bar and palette 3.77, 3.78, 3.80.
- Round 65 leftovers: the Profiler `statusMatch` runs `spansMatching` over up to 20,000 spans as a plain getter on top of the Waterfall's own pass; `failed-activation-row-devtools` on Aurelia 2 missed the error badge in 1 of 25 panels; no e2e for Messaging Preserve log; the Store toolbar order for a non-current row is tested only through the current row.

Feature id: user request 2026-12-18 (tab review, "build all of it"; round 66 authorization item 4). Dependencies: `tab-review-top` first (it changes `tree-view` and the inspector, which some e2e here read).

## What Changes

- Profiler: each waterfall row ends with a muted duration (7); compile and render rows read "<component> template compiled" and "<component> rendered" (7). The activity list uses the shared split pane (3.41). Compare folds rows that did not change into "<n> unchanged", drops the Slow interactions row and strips the component name from Step (3.44). Detail prose in the UI font (3.45). Interaction rows read type and target only (3.47). The router-hook colour differs from navigation in light and dark (3.48). `statusMatch` reuses the Waterfall's match pass (leftover).
- Memory: the creations note shows only as the creations empty state, and "not isolated" becomes the Page memory row's title (11). The toolbar hides while the leak check is open (3.51). The leak line reads "leaky-panel ×1" without "removed 0 s ago" (3.52). The creation flame hides the creator line when it is the selected frame and leaves too-narrow cells unlabelled (3.55). Row names drop "on the page" and "in the app" (3.56).
- Resources: the "Counts cover…" note moves into the Used in title (3.30); Used in reads "app · 2 rendered" (3.31); the container name is the Services link and "Show in Services" goes (3.33); the row badge reads "local" with "local to <component>" in its title (3.34).
- Router: the hooks count is muted and the compact Sources button shows on row hover or focus only (3.57); "Could not test" reads "Could not check" (3.58).
- Messaging: Received by names the owner component (a link to Components) and opens Sources (3.65); the column "Delivered" is "Received by", 0 in the warning colour without "⚠" (3.66); the preview drops the class name and rows drop "(class)" (3.67); the subscribers Kind column hides when every row is empty, and the first subscriber is selected (3.68); the group label reads "Channels in <container>" (3.69).
- Settings: groups Components, Recording, Privacy and Editor, no new setting (3.73); palette toggles use the setting names (3.74); "Show hidden (cached) components" leaves the Hide list (3.75); the Keyboard shortcuts link moves to the top and the element picker hides while Settings is open (3.76).
- Tab bar and palette: tab titles drop "(Alt+[ / Alt+] to switch tabs)"; the tab list hint adds "Commands: Ctrl+K" (3.77); the Timeline title says "messages" (3.78); palette entries show their shortcut in the detail slot (3.80).
- Leftovers: the `failed-activation-row-devtools` race is looked for (time-boxed); e2e for Messaging Preserve log and the Store toolbar order on a non-current row are written (QA runs them).

Not in this change: 3.71 (i18n "Stop watching" wording and action placement) moves with the i18n panel in `plugin-tabs` (round 67); 3.81 (tab actions in the palette) waits for Q7, which the user has not answered; 3.29 ("Injected by" in Services) is the backlog's "Used by" (ASK USER).

Aurelia 1 and 2: both. 0 hook bytes. No dependency, permission or manifest change.

## Capabilities

### Modified Capabilities
- `profiler-tab-ui`, `memory-tab`, `leak-check`, `resources-tab`, `panel-router-tab`, `messaging-tab`, `devtools-settings`, `devtools-panel`, `plugin-ui`.

## Impact

- `src/panel/tabs/profiler-*`, `memory-tab.*`, `leak-check.*`, `creation-flame.*`, `resources-tab.*`, `router-tab.*`, `messaging-tab.*`; `src/sidebar/components/settings-page.*`; `src/panel/panel-app.ts` (tab titles), `src/panel/command-palette.*`; `src/shared/profile.ts`; `src/sidebar/tokens.css` (router-hook colour).
- Unit tests of those files; e2e text updates (QA runs them).
- Docs: `docs/user-guide.md`, Antora `profiler.adoc`, `memory.adoc`, `resources.adoc`, `router.adoc`, `messaging.adoc`, `settings.adoc`, `shortcuts.adoc` if a title changes. Screenshots: QA.
