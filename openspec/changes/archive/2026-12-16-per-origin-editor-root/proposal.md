## Why

Round 51 item 1 from the user: two apps in two tabs of the same browser; Open in editor fails in one because the project root set for the other is used. Roadmap "Next: round 51", order 3.

Cause: the whole editor setting, root included, is one global `localStorage` key `au-devtools.editor` (`src/sidebar/preferences.ts:15` `PREF_EDITOR`), shared by every extension page of every tab: `EditorOpener` reads and writes it (`src/sidebar/editor-opener.ts:15,25,30`), its `effectiveRoot` prefers the saved root over the folder the dev server publishes (`:33-35`), the DevTools link handler reads the same key (`src/devtools/devtools.ts:394`), and `syncSetting` (`src/sidebar/devtools-shell.ts:847`) copies a root saved in one tab into every other open DevTools. Stars and Store pins are already kept per inspected origin (`starsKey`, `storePinKey`), and the shell already knows the origin (`starsOrigin`, `devtools-shell.ts:565-575`).

## What Changes

- The project root is kept per inspected page origin (`location.origin`, for example `http://localhost:5173` and `http://localhost:4181` are two apps), in `au-devtools.editor-root.<origin>`. The editor choice (preset, template, JetBrains port and product) stays one global setting: it names the user's editor, not the app.
- Settings shows the origin the root belongs to ("Project root for localhost:5173").
- One-time migration: a root stored in the old global key moves to the origin of the first surface that detects Aurelia there, and the old key keeps only the editor choice. Other origins start empty and use the folder their dev server publishes, or Settings asks, as today for a new user.
- The link handler and every surface (panel, Elements pane, Sources pane) read the root of their inspected origin; a page with no readable origin (for example `about:blank`) has no saved root.

## Capabilities

### Modified Capabilities
- `devtools-settings`: Editor settings persistence (root per origin), migration.

## Impact

`src/sidebar/preferences.ts`, `src/sidebar/editor-opener.ts`, `src/sidebar/devtools-shell.ts`, `src/sidebar/components/settings-page.ts|html`, `src/devtools/devtools.ts` (`registerLinkHandler`), `src/devtools/link-handler.ts` if it builds the root, docs (user guide, Antora `settings.adoc`). No `types.ts` change; `EditorPrefs.root` stays the field the open call receives. v1: same as v2 (settings are version-independent). No new dependency, permission or pre-hook byte.
