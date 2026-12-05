# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Several files

- [ ] 1.1 Debug host unit (stubbed locator): several matches return the message and all choices; `openFileInEditor` opens line 1 and returns the outcome.
- [ ] 1.2 `inspector-view` unit: choice buttons (5 max), "and <n> more …", activation opens the file and shows the outcome.

## 2. Select parent

- [ ] 2.1 Hook unit: `getConnectedAncestor` returns the nearest connected ancestor host, `gone` when the reference is empty, v1 controller without `parent`.
- [ ] 2.2 `inspector-view` unit: "gone" failures show the text and "Select parent"; panel callback selects; pane callback reveals; no-parent text.

## 3. Frame link

- [ ] 3.1 `state-notice` unit: link only with `openFrames` and iframes; debug host sends `focus: 'frame'`; `panel-app` unit focuses the Frame select or announces the no-frames text.

## 4. E2E, docs, build

- [ ] 4.1 E2E: pane Select parent on `toggled-panel` after Toggle Panel; the pane frame link on the iframe fixture page focuses the panel's Frame select (`iframe-apps-devtools.spec.ts`).
- [ ] 4.2 Sync `openspec/specs` (`component-source-navigation`, `component-inspector`, `elements-sidebar`); user guide navigation and Troubleshooting; Antora `troubleshooting.adoc`, `elements-pane.adoc`.
- [ ] 4.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
