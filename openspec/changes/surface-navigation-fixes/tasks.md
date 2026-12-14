# Tasks

TDD: the failing test first in each group, failing today for the reason the user saw. Re-grep every line reference before editing. Developers run only the touched spec files (`bun test <files>`, targeted e2e) and `bun run lint` (zero warnings); QA runs the full suite once at the end. E2E headless, never `HEADED`, never ports 4180/4181; `scrollIntoViewIfNeeded` before mouse-based picks; rebuild a changed fixture before e2e (v2 `dist` and `dist-prod`). Never assert DOM elements with `toBe`/`toEqual`. Pre-hook at most 3840 bytes; `manifest.json` and `package.json` unchanged; no new permission, dependency or `chrome.debugger`; no lockfile with `private-registry.example`. Never a git worktree. Aurelia 1 first where a check runs on a fixture. Commit each finished task.

## 1. Reproduce (no product change)

- [ ] 1.1 Bug 1: failing unit test for the devtools page listener with a `chrome` mock whose `panel.show` exists and never fires `onShown`: the answer is `{ shown: false }` within 1000 ms (today `true`). E2E in `open-in-aurelia-panel-devtools`: log what headless Chrome does after `show()` (does `onShown` fire?) and run "Panel loaded before" (H1b) on both fixtures, Aurelia 1 first. Record H1a/H1b/H1c in design Results.
- [ ] 1.2 Bug 2: in real headless DevTools on the v2 fixture, dev and production builds, list `getResources()` entries at the template URL with type and the first line of content; record H2. Failing unit test in `tests/source-locator*.spec.ts`/inspector tests: a template URL whose resource is a JS module gives no Open template in Sources.
- [ ] 1.3 Bugs 3, 4: failing unit tests (`createFixture` with `inspector-view`): with `surface="elements"` no "Reveal in Elements panel" button or menu entry; with `surface="sources"` no "Open in Sources" button or menu entry; panel default renders all three.
- [ ] 1.4 Bug 5: e2e in `sources-pane-devtools`, paused in `increment`, both fixtures (Aurelia 1 first): Bindables count, row count, row heights, row texts, `document.activeElement`, the pane's scroll height; record H5a/H5b/H5c and write the failing test for the cause found (unit if it is CSS or render logic, else e2e).

## 2. Open in Aurelia panel (bug 1)

- [ ] 2.1 D1 in `src/devtools/devtools.ts`: wait for `onShown` up to 1000 ms before answering; keep the request for the panel either way; 1.1 unit passes.
- [ ] 2.2 Failing unit test then the visible fallback note in `sidebar-app.html|ts` (plain text, `--space-*` tokens, no sr-only); the live region keeps its announcement.
- [ ] 2.3 If H1b reproduced: failing unit test in `tests/panel-app*.spec.ts`, then the fix in `onOpenPanel` so restore/refresh keep the opened selection.
- [ ] 2.4 `open-in-aurelia-panel-devtools` "Link in real DevTools", "Panel loaded before" and "Headless answer", 8 runs each fixture (Aurelia 1 first); `iframe-apps-devtools` "Open in Aurelia panel in the Elements pane" 8 runs.

## 3. Template in Sources (bug 2)

- [ ] 3.1 D2 in `templateFor`/`findTemplate`/inspector getters; 1.2 unit passes; "Vite build name" and "Compiled module only" unit scenarios pass; the editor path stays `src/components/user-card.html`.
- [ ] 3.2 Update the template e2e "Open template in Sources" (both v2 builds) and keep "Open template in editor" and the Aurelia 1 case; 3 runs.

## 4. Header actions per surface (bugs 3, 4)

- [ ] 4.1 D3: `surface` bindable and the two getters; `sidebar-app.html` passes `elements`, `sources-app.html` passes `sources`; Alt+E / Alt+O guarded by the same getters; 1.3 passes; existing inspector and shortcut tests still pass.
- [ ] 4.2 Update e2e/unit tests that expect Reveal in the Elements pane or Open in Sources in the Sources pane.

## 5. Sources pane Bindables (bug 5)

- [ ] 5.1 D4: fix the cause from 1.4 in the shared code it lives in; 1.4's failing test passes.
- [ ] 5.2 `sources-pane-devtools` "Bindables at a pause" and "Next pause", 3 runs per fixture (Aurelia 1 first).

## 6. Docs and close

- [ ] 6.1 `docs/user-guide.md` and the Antora Elements pane, Sources pane and source navigation pages: the header actions per surface, the Open in Aurelia panel fallback note, when Open template in Sources is offered. Regenerate the screenshots that show these headers (`e2e/docs/screenshots.spec.ts`), commit real changes, revert noise.
- [ ] 6.2 Fill design Results; sync the delta specs into `openspec/specs/elements-sidebar`, `sources-sidebar` and `component-source-navigation`; `openspec validate surface-navigation-fixes --strict`.
- [ ] 6.3 Close the backlog row "(round 28 QA) A real switch of DevTools to the Aurelia tab…" with the Results of 1.1 (the switch stays a manual check in branded Chrome, but the pane no longer claims a switch it cannot see).
- [ ] 6.4 Add bugs 1-5 to the round 44 manual checklist for the user (branded Chrome: Open in Aurelia panel switches or shows the note and the panel has the component; Open template in Sources shows HTML or is not offered; no Elements button in the Elements pane; no Sources button in the Sources pane; Bindables rows at a pause).
