## Why

The panel has ten tabs, a picker, two page toggles and a component tree that can hold hundreds of rows. Reaching a component in another part of the tree, or a tab hidden behind the narrow-width tab menu, takes several clicks or a shortcut the user must remember. A command palette (parity research 2026-12-17, gap 4; backlog "Post-RC1" row "Command palette") gives one key that lists what the panel can do and the components it shows, filtered as the user types.

Feature id: `command-palette` (roadmap round 60 item 2). Dependencies: none (panel only; no hook call, no hook byte).

## What Changes

- Verify first in real DevTools that Ctrl+K / Cmd+K reaches the panel and DevTools does not take it; otherwise Alt+K.
- Ctrl+K / Cmd+K in the Aurelia panel opens "Run a command": a text field over a list of entries:
  - "Go to <tab>" for every tab the page can use;
  - the panel-wide actions that already have a button or shortcut: Start or stop the picker, Hover highlight on/off, Track updates on/off, Settings, Keyboard shortcuts;
  - "Select <component>" for every component row the Components tree has loaded (the selected frame's rows).
- Typing filters by words in any order (case-insensitive); ArrowUp/ArrowDown move, Enter runs the entry, Escape closes and returns focus where it was.
- Each entry calls the same method its button or shortcut calls; nothing new happens on the page.
- The shortcut list (`SHORTCUTS`), the Antora shortcuts page, the guide and the panel spec list the key.

Aurelia 1: works the same (tabs, actions and component rows come from the panel, which already serves both versions).

Not built: tab-specific commands (record, clear, export: the tab keys cover them), routes, services or store paths as entries, recent-command memory, the palette in the Elements and Sources panes.

## Capabilities

### Modified Capabilities
- `devtools-panel`: a command palette over tabs, panel actions and component rows.

## Impact

- New panel-only component `src/panel/command-palette.ts|html|css`, registered in `src/panel/main.ts`; `src/panel/panel-app.ts|html` (key, entries, open state); `src/panel/tabs/components-tab.ts` (the loaded rows as `{ id, name }`).
- `src/shared/shortcuts.ts`, `docs/antora/modules/ROOT/pages/shortcuts.adoc`, `docs/user-guide.md`, Antora panel overview page (`index.adoc`), `openspec/specs/devtools-panel`.
- Unit test `tests/command-palette.spec.ts` (rendered with `createFixture`), e2e in real DevTools on both fixtures.
- No new dependency, permission or manifest change; no hook or pre-hook byte.
