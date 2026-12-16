## Context

Contracts: architecture section 4 (only `sidebar-debug-host.ts` and `devtools.ts` touch `chrome.*`; preferences are `localStorage` of the extension origin, shared by all its pages and tabs).

## Decisions

**D1 Key: the inspected page origin.** `editorRootKey(origin) = 'au-devtools.editor-root.' + origin`. Origin, not URL or path: a dev server serves one project per origin, and the stars and Store pins already use it, so the user meets one rule. Rejected: the detected `workspace.root` as key (absent on most servers, and it is the value, not an id); per tab id (lost on every DevTools reopen).

**D2 Only the root moves.** `au-devtools.editor` keeps `{ preset, template, port, product }` and drops `root` on save. `EditorOpener` gets `origin: string | null` (set by the shell where it sets `starsOrigin`, and on navigation), `root` read from `editorRootKey(origin)`; `save(prefs)` writes the root to the origin key (removes the key when empty) and the rest to the global key; `effectiveRoot` = origin root, else detected root. Settings binds the same `prefs` object, so the page code changes only in its label.

**D3 Migration once.** `migrateEditorRoot(origin)`: when the global value still has a non-empty `root` and the origin has no own key, write that root to the origin key and rewrite the global value without `root`. Runs through `EditorOpener.claimOldRoot()`, which the shell calls once Aurelia is detected on the origin (on detection, and when the origin changes while detected); plain reads, the link handler included, never move it, so a page without Aurelia cannot take the root. The first surface that detects Aurelia wins; for a user with one app (the common case) that is the right app; with two apps open at update time, the other app shows the dev-server folder or the Settings prompt once. Rejected: keeping the old root as fallback for every origin (that is the bug); asking the user (a dialog for a one-time move).

**D4 Sync.** `syncSetting` reacts to `au-devtools.editor` and to the own origin's root key only; a root saved for another origin does not change this surface.

**D5 Link handler.** `registerLinkHandler` `prefs` becomes async-aware: it reads `inspectedOrigin()` (already used by `detectRoot`) and returns `{ ...globalPrefs, root: rootFor(origin) }`. If `createLinkHandler` expects a sync `prefs`, the root is read inside its `detectRoot` step instead (whichever is the smaller diff; grep the handler).

## Risks

- A user who runs two apps on one origin (same port, different projects at different times) shares one root, as today. Documented in the guide.

## Results

- Reproduced first: `e2e/tests/editor-root-per-origin-devtools.spec.ts` (v2 on 4192 and v1 on 4175 in two tabs, two DevTools, a local server as the editor) failed on the old build: the v2 tab sent `C:/dev/app-b/src/components/user-card.ts`, the root saved in the v1 tab. It passes after the change.
- Built as D1-D5. `readEditorPrefs(origin)` and `writeEditorPrefs(origin, prefs)` in `src/sidebar/preferences.ts` hold the split and the one-time migration; `EditorOpener.setOrigin` is called by the shell where it reads the stars origin (attach, navigation, frame change). An opaque origin (`"null"`, for example about:blank) keeps no root.
- D5: `LinkHandlerDeps.prefs` may return a promise; the devtools page passes `inspectedOrigin().then(readEditorPrefs)`.
- Unit tests that seeded a global root now give their opener the test origin, as the shell does.
- Manual checklist (headless only so far): in branded Chrome open two apps in two tabs, save a different project root in each, and check Open in editor opens each file in its own project; after updating the extension, the root saved before survives for the first app you open DevTools on, and Settings says "Project root for <host>".
