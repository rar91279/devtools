# Design

## Context

At `af4f624`, `src/sidebar/sidebar-debug-host.ts`:

- lines 91-121: `EditorTarget`, `editorChoice`, `notOpened`, `noServiceClass`, `EditorFileChoice`, `EditorOpenResult`;
- lines 1359-1379: `openInEditor`, `openFileInEditor`, `openEditorAt` (`projectFile`, `editorUrl`, `openEditorUrl`, `navigator.clipboard.writeText`, the "Opened …" and "did not open" texts);
- lines 1381-1399: `locateForEditor(target)`: `evalPage` of `sourceTextVia(…)` and `this.locator` (`SourceLocator`), the only part that needs the inspected page.

`src/sidebar/editor-opener.ts` (64 lines) is `EditorOpener` behind `IEditorOpener` (DI singleton): Editor prefs, the detected project root, the "not available" reasons, `open(target)` and `openFile(choice)` calling `debugHost.openInEditor` / `openFileInEditor`, and the announcement. Callers: inspector, Router, Services, Messaging, Profiler, Timeline, Store tabs, the stack trace.

Tests: `tests/sidebar-debug-host-editor.spec.ts` (156 lines) drives `host.openInEditor` with a stubbed `host.locator`, `fetch`, `window.open` and `navigator.clipboard`; `tests/sidebar-debug-host.spec.ts:874` has one more `openInEditor` case; `tests/editor-opener.spec.ts` covers `EditorOpener`.

Dead code found in these files: in the component search eval (`sidebar-debug-host.ts` about line 1157), `else if (hook.getAllInfo)` after `else if (hook.getComponentTree)` can never run, because the hook the devtools page injects is always this build's and has `getComponentTree`; the second `getAllInfo` fallback (about line 1250, after a tree miss) is reachable and stays. `DETACHED_REASON` (`property-list.ts:14`) is exported and never read.

Round 19 assumption: no round 19 change touches these files.

## Decisions

**D1 Module.** `src/sidebar/editor-open.ts` exports the three types, `editorChoice`, `notOpened`, `noServiceClass`, `openEditorAt` and:

```ts
export function openLocated(located: Located | { error: string; choices?: SourcePath[] }, prefs: EditorPrefs): Promise<EditorOpenResult>
```

with today's `openInEditor` body after the `locateForEditor` call. It imports from `../shared/editor-link` and `./source-locator` (types only), never `chrome`.

**D2 Host.** `locateForEditor` becomes public with the same body; `openInEditor`, `openFileInEditor`, `openEditorAt` and the moved helpers are deleted. The host no longer calls `navigator.clipboard`, `openEditorUrl` or `editorUrl`.

**D3 Opener.** `EditorOpener.open(target)` runs `openLocated(await this.debugHost.locateForEditor(target), prefs)` inside the existing `run`, and `openFile(choice)` runs `openEditorAt({ absolute: choice.absolute }, 1, 1, prefs)`. The reasons, the "(project folder from your dev server)" suffix and the announcement are unchanged.

**D4 Tests move, texts stay.** `tests/sidebar-debug-host-editor.spec.ts` is renamed `tests/editor-open.spec.ts`; each case calls `openLocated(await host.locateForEditor(site), prefs)` (the host and its stubbed locator as today) and asserts the same result objects and messages, character for character. The count of `expect` calls with a message string is the same before and after.

**D5 Dead code.** Delete the unreachable `getAllInfo` branch and `DETACHED_REASON`.

## Risks

- A message drifting during the move. Mitigation: D4 keeps every expected string; `grep -c` of "could not find", "Allow unsigned requests", "did not answer", "is outside the project folder", "Opened " in `src/sidebar` is the same before and after.

## Outcome

- D1 as designed: `src/sidebar/editor-open.ts` (64 lines, no `chrome.*`, no DI) holds the three types, `editorChoice`, `notOpened`, `noServiceClass`, `openLocated` and `openEditorAt`, moved unchanged (dedented by 2 for the two methods).
- D2/D3 deviation: the host keeps `openInEditor(target, prefs)` and `openFileInEditor(choice, prefs)` as one-line delegates (`locateForEditor` then `openLocated`, and `openEditorAt`), and `EditorOpener` is unchanged apart from its type import. Following D3 would have changed the stubs in seven specs (`editor-opener`, `inspector-view`, Router, Services, Messaging, Profiler, Timeline), against this round's rule that the unit suite stays unchanged. `locateForEditor` is public. The host has no `clipboard`, `editorUrl` or `openEditorUrl` and went from 1777 to 1705 lines.
- D4 deviation: `tests/editor-open.spec.ts` already exists (it tests `openEditorUrl` in `shared/editor-link`), so the moved spec is `tests/editor-open-located.spec.ts`, with all 17 cases calling `openLocated(await host.locateForEditor(…), prefs)` and the same expected texts. The `openInEditor` cases in `tests/sidebar-debug-host.spec.ts` stay, since they now cover the delegate.
- D5 as designed.
- `bun test` 2681 pass, the baseline. Message `grep -c` in `src/sidebar`: could not find 1, Allow unsigned requests 2, did not answer 2, is outside the project folder 1, "Opened " 5, before and after. `dist/build/prehook.js` byte-identical (sha256 `ee722e82...9424`).
- E2E: full suite 535 of 536 in one run, headless. The failure, "Select parent in the Elements pane reveals the nearest ancestor still on the page" (Reveal in Elements, a path this item does not touch), passed 4 of 4 rerun alone. Docs screenshots 18 of 18; the 25 rewritten PNGs were byte noise and reverted.
- Senior Engineer review (self): no `chrome.*` in `editor-open.ts`, no message changed, every moved line unchanged apart from the dedent and the two function headers.
