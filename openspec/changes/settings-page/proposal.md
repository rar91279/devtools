## Why

Settings is a dropdown dialog over the current view. It has grown to five groups and is cramped in the narrow Elements pane. The user asked for a separate Settings page opened by the gear (backlog "## round-7" item 2). About 30 keyboard shortcuts exist only in the docs; nothing inside DevTools lists them (`ux-audit-round-7.md` finding 9).

Roadmap feature id: `settings-page` (roadmap "Next: round 7", item 4; backlog round-7 #2; architecture §13 R7-4).
Dependencies: `devtools-settings`, `devtools-panel`, `elements-sidebar`, item 2 `workspace-editor-root` (detected-root row moves with the Editor group), item 3 `lifecycle-hook-navigation` (Alt+Shift+O listed).

## What Changes

- The gear swaps the content area below the header for a full-height Settings page with the existing groups and fields, in both surfaces. The tab bar and the open tab's state stay underneath and come back unchanged.
- Back button, Escape and the gear close the page. Focus goes to the heading on open and back to the gear on close.
- A **Keyboard shortcuts** section lists every shortcut from one table in `src/shared/shortcuts.ts`; a unit test keeps `shortcuts.adoc` in sync with it.
- `?` (outside text fields) opens Settings at the Keyboard shortcuts section.
- Footer link "All shortcuts and docs".
- Aurelia 1 and 2 alike (UI only).

Out of scope: a Chrome `options_page` (rejected in the backlog), new settings, rebinding shortcuts, search in Settings.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `devtools-settings`: REMOVED "Settings dialog from the gear", ADDED "Settings page from the gear"; ADDED keyboard shortcuts section and `?`.

## Impact

- `src/sidebar/components/settings-popover.ts|html` renamed to `settings-page.ts|html` (registered in `src/sidebar/main.ts` and `src/panel/main.ts`); field id exports (`ROOT_FIELD_ID`, `TEMPLATE_FIELD_ID`, `BUFFER_FIELD_ID`) kept.
- `src/sidebar/devtools-shell.ts` (open/close, focus return, `?`), `src/panel/panel-app.html`, `src/sidebar/sidebar-app.html` (content area swap with `show.bind` so tab state survives), `sidebar-app.css` (container queries).
- New `src/shared/shortcuts.ts`.
- Tests: settings page spec (replaces the popover spec), shell, `tests/shortcuts.spec.ts`; e2e settings specs updated.
- Docs: user guide Settings and Keyboard shortcuts, Antora `settings.adoc`, `shortcuts.adoc`, screenshots of the Settings page.
- No new dependency, no manifest change, no pref key change.
