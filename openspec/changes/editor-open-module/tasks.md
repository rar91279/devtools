# Tasks

Behaviour-neutral refactor. Record the baseline first (`bun test` count, `sha256sum dist/build/prehook.js` after `bun run build`, the D4/Risks `grep -c` counts). Every group ends with `bun test` and `bun run lint` green. E2E headless only; never `HEADED`; never ports 4180/4181.

Starts after round 19; independent of round 20 items 1-3 and 5.

## 1. Module (D1-D4)

- [ ] 1.1 Rename `tests/sidebar-debug-host-editor.spec.ts` to `tests/editor-open.spec.ts` and point each case at `openLocated(await host.locateForEditor(…), prefs)`; move the `openInEditor` case from `tests/sidebar-debug-host.spec.ts`. Fails until D1-D2.
- [ ] 1.2 Implement D1 and D2 (one commit: the moved block shown as moved).
- [ ] 1.3 Implement D3; `tests/editor-opener.spec.ts` passes unchanged.
- [ ] 1.4 Update the imports in `inspector-view.ts` and `services-tab.ts`; `grep -rn "from '.*sidebar-debug-host'" src | grep -i "editor\|noServiceClass"` is empty.
- [ ] 1.5 `grep -n "clipboard\|openEditorUrl\|editorUrl" src/sidebar/sidebar-debug-host.ts` is empty; the `inspectedWindow.eval` single-helper test stays green.

## 2. Dead code (D5)

- [ ] 2.1 Delete the unreachable `hook.getAllInfo` branch of the component search and `DETACHED_REASON`; the search tests pass unchanged.

## 3. Proof

- [ ] 3.1 `bun test`: the baseline count (cases moved, none dropped); message `grep -c` counts unchanged.
- [ ] 3.2 `bun run build`; `dist/build/prehook.js` byte-identical to the baseline.
- [ ] 3.3 Full Playwright suite, headless, green (the editor e2e with stub servers included); `e2e/docs/screenshots.spec.ts`: only timestamp or bundle-hash noise (reverted).
- [ ] 3.4 Update the `sidebar-debug-host.ts` line in `CLAUDE.md`'s Key Files only if it names editor-open (it does not today; no change expected).
- [ ] 3.5 Senior Engineer review: no `chrome.*` in `editor-open.ts`, no message changed, host smaller by the moved block.
