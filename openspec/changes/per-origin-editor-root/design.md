## Context

Contracts: architecture section 4 (only `sidebar-debug-host.ts` and `devtools.ts` touch `chrome.*`; preferences are `localStorage` of the extension origin, shared by all its pages and tabs).

## Decisions

**D1 Key: the inspected page origin.** `editorRootKey(origin) = 'au-devtools.editor-root.' + origin`. Origin, not URL or path: a dev server serves one project per origin, and the stars and Store pins already use it, so the user meets one rule. Rejected: the detected `workspace.root` as key (absent on most servers, and it is the value, not an id); per tab id (lost on every DevTools reopen).

**D2 Only the root moves.** `au-devtools.editor` keeps `{ preset, template, port, product }` and drops `root` on save. `EditorOpener` gets `origin: string | null` (set by the shell where it sets `starsOrigin`, and on navigation), `root` read from `editorRootKey(origin)`; `save(prefs)` writes the root to the origin key (removes the key when empty) and the rest to the global key; `effectiveRoot` = origin root, else detected root. Settings binds the same `prefs` object, so the page code changes only in its label.

**D3 Migration once.** `migrateEditorRoot(origin)`: when the global value still has a non-empty `root` and the origin has no own key, write that root to the origin key and rewrite the global value without `root`. Runs in `EditorOpener` when its origin is first set, and in the link handler before it reads. The first surface to read wins; for a user with one app (the common case) that is the right app; with two apps open at update time, the other app shows the dev-server folder or the Settings prompt once. Rejected: keeping the old root as fallback for every origin (that is the bug); asking the user (a dialog for a one-time move).

**D4 Sync.** `syncSetting` reacts to `au-devtools.editor` and to the own origin's root key only; a root saved for another origin does not change this surface.

**D5 Link handler.** `registerLinkHandler` `prefs` becomes async-aware: it reads `inspectedOrigin()` (already used by `detectRoot`) and returns `{ ...globalPrefs, root: rootFor(origin) }`. If `createLinkHandler` expects a sync `prefs`, the root is read inside its `detectRoot` step instead (whichever is the smaller diff; grep the handler).

## Risks

- A user who runs two apps on one origin (same port, different projects at different times) shares one root, as today. Documented in the guide.

## Results

(filled by the developer)
