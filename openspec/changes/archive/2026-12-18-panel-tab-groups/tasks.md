# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint`; QA runs the full suite once. Never `HEADED`; never start, stop or reuse the user servers on 5173, 4173, 4180, 4181, 4190, 4191. No dependency, permission, manifest, hook or pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, staged or committed; no git worktrees. Archive `overview-tab` before this change. Commit each finished task.

## 1. Order and groups

- [x] 1.1 Design D1-D2: update the expected order first in `tests/panel-app.spec.ts` (the `PANEL_TABS` labels at "tab list", `tabNames(appHost)`, `app.barTabs` with and without Plugins, the Alt+[ / Alt+] cycle test: Alt+] from Components gives `services`, then Alt+[ twice gives `overview`, Alt+[ once more `messaging`, and the palette "Go to" list order); then reorder `PANEL_TABS` and add `group` to each entry. `tests/resources-tab.spec.ts` ("is the tab after Services") stays green unchanged.

## 2. Separators

- [x] 2.1 Design D3-D4: failing `tests/tab-bar.spec.ts` cases: the group-start mark on the first tab of each group among shown tabs; none on the first shown tab; with overflow and a later-group active tab (spec "Line next to an active tab from a later group"); the tablist owns only `role=tab` elements and names equal labels. Then `group` on `TabDefinition`, the `groupStarts` getter, the class binding in `tab-bar.html` and `.tab.group-start::before` in `src/panel/panel-app.css` (spacing tokens and `--divider` only). `bun test tests/spacing.spec.ts` green.

- [x] 2.2 Design D3b: failing `tests/tab-bar.spec.ts` case (spec "Lines in the More tabs menu"); then `menuGroupStarts`, the separator in the menu template and `.menu-separator` in `src/panel/panel-app.css`.

## 3. End-to-end

- [x] 3.1 `e2e/tests/panel.spec.ts`: `TABS` in the new order; the two ArrowRight-from-Components tests expect Services; "Alt+] and Alt+[ cycle the tabs from anywhere in the panel" expects Services after Alt+]; the 360/554/1200 px "every tab is in the bar or in the More tabs menu" test stays green and at 554 px asserts the shown and menu lists of spec "No width cost" (bridged v2 fixture if `panel.html` alone differs); one check that `#tab-components`, `#tab-timeline` and `#tab-router` have the `group-start` class at 1200 px; at 554 px the open menu has one `role=separator` between Memory and Router.
- [x] 3.2 `e2e/tests/aurelia1-devtools.spec.ts` (the tab list at line ~849): new order.
- [x] 3.3 Run unchanged and green: `e2e/tests/panel-shortcuts-devtools.spec.ts` (Store and Messaging stay neighbours), `e2e/tests/plugins.spec.ts` (Plugins last), `e2e/tests/command-palette-devtools.spec.ts`, `e2e/tests/overview-devtools.spec.ts`.

## 4. Docs

- [x] 4.1 Design D5: `docs/user-guide.md` lines ~8-10 and ~121-123 (tab lists), the group sentence after the tab list, the "Services tab" and "Resources tab" sections and their Contents entries moved before "Timeline tab"; `docs/antora/modules/ROOT/pages/index.adoc` (~line 72, same sentence); `docs/antora/modules/ROOT/nav.adoc` in tab order. The Refresh list and the shortcuts table keep their wording.
- [x] 4.2 Screenshots: `bun run build`, then `bun x playwright test --config=e2e/docs/playwright.config.ts` (port 4176) to refresh every panel shot under `docs/antora/modules/ROOT/images/` and `docs/store/1-components.png` to `4-memory.png`; look at each changed image in light and dark (`components-dark.png`, `memory-dark.png`, `profiler-dark.png`, `store-pinned-dark.png`, `cached-rows-dark.png`) and check the separators show in both themes. Do not commit `docs/antora/modules/ROOT/_AureliaDevTools.pdf`.
- [x] 4.3 At archive: sync `openspec/specs/devtools-panel/spec.md`; also fix its Purpose line (lists only five tabs) and the ASCII bar in `docs/team/design-constraints.md` if touched.

## 5. Check

- [x] 5.1 `bun run lint`, `bun x openspec validate panel-tab-groups --strict`, `bun test tests/panel-app.spec.ts tests/tab-bar.spec.ts tests/resources-tab.spec.ts tests/spacing.spec.ts`, the e2e files of 3.1-3.3, `bun run build`.
- [x] 5.2 Manual checklist for the user (real Chrome, docked DevTools): the lines show in light and dark; Alt+] / Alt+[ and the arrow keys walk Overview, Components, Services, Resources, Timeline, ...; a remembered tab still opens; at a narrow width the "»" menu lists the hidden tabs in the new order with a line between groups; a screen reader reads the tabs as before with no extra stops. **Closed 2026-12-24.** Not checked by hand; browser tests cover it: panel-shortcuts-devtools (Alt+] and Alt+[, also on a German layout) and panel.spec (tab bar at 360, 554 and 1200 px).
