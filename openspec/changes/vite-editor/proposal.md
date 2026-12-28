## Why

Feature R100/14 (group 5, review point 9 and a decision of the user, M). Depends on R100/1 (the place of the message).

Somebody with VS Code presses Editor and lands in settings about port 63342. The dev server of Vite can open the editor by itself.

## What Changes

- A new entry in Open with: `Dev server (Vite)`.
- It is the default on a page that a Vite dev server serves, until somebody chooses an editor. Every other page stays with JetBrains. A choice always counts.
- For six seconds: `Sent counter.ts:3 to the dev server. Nothing opened? Settings > Editor`

**Aurelia 1:** the same; it depends on the server, not on Aurelia.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `devtools-settings`: Editor settings; Vite is the default on its pages
- `component-source-navigation`: Open through the Vite dev server; Editor title names the program
- `devtools-link-handling`: DevTools links through the Vite dev server

## Impact

- `src/shared/editor-link.ts`, `src/shared/version-proof.ts`, `src/sidebar/editor-opener.ts`, `editor-open.ts`, `preferences.ts`, `sidebar-debug-host.ts`, the Settings page, `src/devtools/link-handler.ts`, `src/devtools/devtools.ts`
- Bytes: 0 in the hook files.
