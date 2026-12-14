## Context

Editor preference: one key, `au-devtools.editor` (`PREF_EDITOR` in `src/sidebar/preferences.ts`), parsed by `parseEditorPrefs` (`src/shared/editor-link.ts`). Readers and writers:

- `EditorOpener` (`src/sidebar/editor-opener.ts`), a singleton per surface: reads at construction and in `load()`, writes in `save()`. Each shell (`DevtoolsShell.editor`) calls `load()` from `restoreSettings()` and again from `syncSetting()` on the `storage` event, and `save()` from `applySetting('editor', …)`.
- `settings-page` gets `editor.bind="editor.prefs"` (panel `panel-app.html`, Elements pane `sidebar-app.html`; the Sources pane has no Settings) and emits a new prefs object on each change.
- The devtools page's link handler (`src/devtools/devtools.ts` `registerLinkHandler`) reads the key on each DevTools link.

All three surfaces and the devtools page are pages of the same extension origin, so they share `localStorage`.

Opening: `EditorOpener.open` → `debugHost.openInEditor` → `openLocated`/`openEditorAt` (`src/sidebar/editor-open.ts`) → `openEditorUrl(link)` (`src/shared/editor-link.ts`). For a non-`http(s)` link the default opener is `window.open(link, '_blank')`. The link handler passes its own opener, `chrome.tabs.update(inspectedTabId, { url })`, with the comment "custom-scheme links go through the inspected tab, which needs no user gesture and leaves no blank tab". The panel and the panes never got that opener.

Test gap: `e2e/tests/open-in-editor-devtools.spec.ts` sets the editor with `VM.applySetting('editor', { preset: 'custom', template: 'http://…' })`, so neither the select nor a custom scheme is ever exercised.

## Hypotheses (confirm by reproduction before fixing)

- **H7/H8 (bugs 7 and 8), most likely**: `<select value.to-view="editor.preset">` with `<option repeat.for>` children. The select's value is applied when the binding binds, before the repeat has rendered its options; a `to-view` binding does not subscribe to the select observer, so Aurelia does not re-apply the value once the options appear. The browser then shows the first option, "JetBrains IDEs", whatever is stored. The user picks Zed, it is saved (bug 7 shows Zed really opens), but on the next open of Settings the select reads JetBrains again: it looks unsaved (bug 8) and contradicts what opens (bug 7). The same pattern may affect the JetBrains port select. Reproduce with `createFixture`: store `{ preset: 'zed' }`, open Settings, read `select.value` and the selected option's text.
- **H8b**: a stale writer: one surface emits its whole stale `editor` object on an unrelated field change (root, port) and overwrites the other surface's newer preset. Reproduce: panel saves Zed, the pane (without a `storage` event in between) changes the root; read the stored preset.
- **H8c**: the stored value is rejected on read (`parseEditorPrefs` falls back to the default preset). Unlikely: the presets are listed; check with the exact JSON the select writes.
- **H6 (bug 6), most likely**: `window.open('zed://…', '_blank')` from an extension page opens a new tab that Chrome hands to the OS. The first launch shows Chrome's "Open Zed?" prompt and the tab goes away; a later launch from the same page without a fresh user activation (the open runs after the async source-map lookup) is blocked or deduplicated by Chrome's external-protocol throttle, which leaves the new `about:blank` tab: "only empty chrome Page". Reproduce in real headless DevTools with the opener observed (see D2), counting pages in the browser context after two opens; never with a registered real editor.
- **H6b**: the second open resolves a different link (for example a `{path}` with a leading slash removed twice). Check the two links the stub receives.

## Decisions

- **D1 (bugs 7, 8)**: bind each option's selection to the stored value (`selected.bind="preset.value === editor.preset"` on the option, a comparison in the template as CLAUDE.md asks), or an equivalent that applies after the options render; the same for the JetBrains port select if H7 shows there too. No change to the storage key or format. If H8b reproduces, the settings page emits only the field that changed and the shell merges it into the freshly read stored prefs (`{ ...readPref(PREF_EDITOR…), ...change }`) before `save()`.
- **D2 (bug 6)**: one custom-scheme opener for every surface: `SidebarDebugHost.openExternal(url)` = `chrome.tabs.update(inspectedTabId, { url })`, the link handler's opener, passed down to `openEditorAt`/`openEditorUrl`. `openEditorUrl` keeps its injectable opener for tests; its `window.open` default goes away so no caller can fall back to it. `chrome.tabs.update` on the inspected tab needs no new permission (the link handler already uses it) and Chrome does not navigate the page for an external-protocol URL. Tests stub the opener; no test starts a real editor.
- **D3**: if H6 does not reproduce (the second open opens no blank tab in headless DevTools), the fix still lands (it removes the only `window.open` path) and Results says the blank tab could only be confirmed in branded Chrome; the user checklist covers it.

## Risks

- `chrome.tabs.update` with an unregistered scheme does nothing visible; today `window.open` returned a window, so "opened" was reported. Keep the message "Opened … in Zed" only when `chrome.tabs.update` resolves; an unregistered scheme cannot be detected either way (documented limit, unchanged).

## Results

- **H7 reproduced** (bugs 7, 8): `settings-page editor group > shows the stored zed/vscode/custom preset when Settings opens` and `keeps showing a chosen preset after Settings closes and opens again` failed with "jetbrains"/"JetBrains IDEs"; the real-DevTools test `Zed picked in the panel Settings is still shown after reopening DevTools, in the panel and the Elements pane` failed against the old template with Expected "zed", Received "jetbrains". D1 as built: `value.bind` (two-way) on the select instead of `selected.bind` on the options: Aurelia's select observer only watches its options (MutationObserver) when the binding subscribes to the select, and happy-dom drops `selected` set on an option before it is inserted, so `selected.bind` could not be tested. The JetBrains port select already rendered the stored port (its `selected.attr` tests passed); unchanged.
- **H8b not reproduced**: `shell editor settings > keeps the preset one surface stored when the other then changes only the root` passes before the fix, because the `storage` event reloads the other surface's prefs before it writes; D1's merge was not built.
- **H8c not reproduced**: the stored JSON parses to the chosen preset (the unit tests above read it back).
- **H6 (bug 6)**: the blank tab cannot be reproduced headless (no external-protocol handler there), so D3 applies. The unit tests `SidebarDebugHost > open in editor > opens vscode/zed links through the inspected tab every time, never with window.open` failed before the fix (`window.open` was called, `chrome.tabs.update` never). The real-DevTools tests `the VS Code/Zed chosen in Settings opens two components in a row through the inspected tab, with no new tab` record two `chrome.tabs.update(inspectedTabId, …)` links, no `window.open` and the same page count. The old tests that called the real `window.open` (and could start an installed editor) are replaced.
- **H6b not reproduced**: both links in the e2e are distinct and well formed.
- Manual checks for the round 44 checklist (branded Chrome): choose Zed in Settings, close and reopen DevTools, Settings shows Zed in the panel and the Elements pane; Open in editor on one component and then on a second one opens Zed both times and no empty tab appears; the same with VS Code.
