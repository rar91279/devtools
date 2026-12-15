# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite once. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency or permission; pre-hook untouched. Runs after `per-origin-editor-root`. Commit each finished task.

## 1. Resources facts (item 4)

- [ ] 1.1 Failing tests "Refresh keeps the nodes" (`tests/resources-tab.spec.ts`) and e2e "No shift in Chrome" (`e2e/tests/resources-devtools.spec.ts`); record today's movement in Results.
- [ ] 1.2 Design D3; 1.1 passes; existing Resources tests stay green.

## 2. Remove the panel link (item 6)

- [ ] 2.1 Failing tests: "Owner link from the pane" and the same for declaring, child, Data flow hop and slot frame (`tests/inspector-view.spec.ts`); "Notice text" (`tests/state-texts.spec.ts`); e2e "Pane without the bar" and "Owner link in Chrome" on both fixtures.
- [ ] 2.2 Design D2: `select-component` in `sidebar-app.html`, `selectInPane`, `selectById` without `openPanel`.
- [ ] 2.3 Delete the bar, note, frames button, `openPanel`, the pane message listener and their tests (`open-in-aurelia-panel-devtools.spec.ts`, link parts of `iframe-apps-devtools.spec.ts` renamed to "Elements pane in a same-origin iframe", `sidebar.spec.ts`, `tests/sidebar-app.spec.ts`); keep `inspectAurelia()` delivery and its tests green; grep `openPanel`, `open-panel-`, `Switch to the Aurelia tab`, `Show the frames` in `src/`, `tests/`, `e2e/`, `docs/` (team history excepted) so none is left.
- [ ] 2.4 Docs: user guide and Antora `elements-pane.adoc` drop the bar and say the Aurelia tab follows the Elements selection; docs screenshots of the pane regenerated.

## 3. Check

- [ ] 3.1 Results filled; manual checklist lines (branded Chrome: no bar in the Elements pane; owner link in the pane shows the owner; Resources "Show in Services" row does not move on hover); `openspec validate pane-link-and-layout --strict`.
