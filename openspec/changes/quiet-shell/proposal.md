## Why

At the default DevTools width the tab bar cuts "Messaging" and hides "Plugins" with no way to reach it; on Aurelia 1 a Profiler tab only says it needs Aurelia 2, and a Plugins tab without plugins shows a code sample for plugin authors (`ux-walkthrough-round-10.md` W4). Both toolbars carry icon toggles that duplicate Settings and need a hover (dashed square, chain link; W6, `ux-heuristics-round-10.md` H11). Settings has a heading that looks like a button, a long shortcut table, hints for presets that do not use them, and scrolls sideways at narrow widths (W14, H10).

Roadmap feature id: `quiet-shell` (roadmap "Next: round 10", item 2; architecture §16 R10-2).
Dependencies: `detection-states` (both edit the shell toolbars).

## What Changes

- Profiler is not in the tab list on Aurelia 1; Plugins is in the tab list only while a plugin panel exists.
- Tabs that do not fit go into one "»" More tabs menu, at every width; it replaces the below-400 px dropdown. The active tab always stays visible.
- The panel toolbar keeps Pick and Settings; the "Highlight on hover" toggle goes (Settings and Alt+H keep it). The Settings button uses the DevTools gear icon.
- The pane toolbar keeps Pick, Find component and Settings; the follow-selection toggle goes (Settings keeps it). While following is off, a strip says so with "Follow again".
- Settings: shortcut tables become their own "Keyboard shortcuts" view; the buffer size moves into General; the placeholder hint shows only for Custom URL; the Link handling sentence moves to the user guide; the heading gets no focus ring; no horizontal scroll at 200 px.
- Aurelia 1 and 2.

Out of scope: hiding Store or Router tabs on pages without them (round-11 candidate 4), new settings.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `devtools-panel`: ADDED tab list per page and "»" overflow; REMOVED "Feature tab list", "Narrow tab overflow", "Panel actions toolbar", "Aurelia 1 tabs are marked".
- `elements-sidebar`: ADDED pane toolbar and not-following strip; REMOVED "Follow-selection toggle stays in the toolbar".
- `plugin-ui`: ADDED Plugins tab only with plugin panels; REMOVED "Plugins tab without plugin panels".
- `devtools-settings`: MODIFIED "Settings page from the gear", "Question mark opens the shortcuts"; ADDED shortcuts view and placeholder hint rule; REMOVED "Keyboard shortcuts section", "Editor settings hint", "Link handling hint in the Editor group".

## Impact

- `src/sidebar/components/tab-bar.ts|html` (overflow), `src/panel/panel-app.ts|html` (tab list, toolbar), `src/sidebar/sidebar-app.html|ts` (toolbar, strip), `src/sidebar/components/settings-page.ts|html`, `src/sidebar/sidebar-app.css`, `src/panel/tabs/plugins-tab.*` (empty state removed).
- Tests: `tab-bar`, `panel-app`, `sidebar-app`, `settings-page`, `plugins-tab` units; e2e `panel-shell.spec.ts` (or the tab-bar spec), `settings*.spec.ts`, `plugins*.spec.ts`, v1 panel spec.
- Docs: user guide (Panel, Settings, Plugin API gets the code sample), Antora pages and screenshots of the tab bar.
- No new dependency, permission or hook method.
