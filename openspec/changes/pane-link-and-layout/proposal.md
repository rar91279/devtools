## Why

Round 51 items 4 and 6 from the user's manual check (roadmap "Next: round 51", order 4). Two small UI items, one change.

- Item 6 (bug-4.png): the Elements pane's bottom bar "Open in Aurelia panel", after a click "Switch to the Aurelia tab — Selected app in the Aurelia panel. Click the Aurelia tab at the top of DevTools to see it." The user asks what it does and whether it is worth having. What it does: `sidebar-app.ts:47-56` sends `au-devtools:open-panel` to the devtools page, which selects the component in the panel and calls `ExtensionPanel.show()` (`devtools.ts:467-484`). Chrome runs `show()` only inside a user action DevTools itself dispatches, never from a runtime message, so in branded Chrome it never switches (the spec says so: elements-sidebar "Chrome ignores show from the pane"); the user always gets the "click the tab yourself" note. Selecting in the panel adds nothing either: with Follow Elements selection on (default) the panel already follows `$0`. Project Owner decision: remove it (ponytail: a button whose only effect is to tell the user to click a tab costs space and trust). The same dead path is used by the not-found notice button "Show the frames in the Aurelia panel" (`state-notice.html:9`) and by the in-pane links to another component (owner, declaring component, child, Data flow hop, slot frame: `inspector-view.ts:1194-1200` `selectById` calls `openPanel` when the inspector has no `selectComponent`). Those links become real actions inside the pane: they show the target component in the Elements pane itself (`selectComponentByKey`, the picker's path). The frames button becomes plain text. Kept: the devtools page's open-panel delivery for `inspectAurelia()` from the Console (a different, DevTools-dispatched path).
- Item 4 (bug-3.png): layout shift on "Registered in  Root container  → Show in Services" in the Resources detail. Causes: the `facts` getter (`resources-tab.ts:181-189`) builds new objects on every read and the `repeat.for` over it (`resources-tab.html:45-48`) has no key, so every `refresh()` (each tree change, `:116-145`) and the two-step `rows`/`version` assignment (`:141-142`) re-create the `dt`/`dd` nodes, which flickers and drops the hover under the pointer; and the 20 px `inline-flex` button (`.text-btn`) inside a code-font `dd` makes that row taller than the others and aligns on its baseline.

## What Changes

- Elements pane: no "Open in Aurelia panel" bar, no panel note, no "Show the frames in the Aurelia panel" button (the notice says "App in an iframe? Open the Aurelia panel to pick its frame."). In-pane component links select the target in the pane on Aurelia 1 and 2. `SidebarDebugHost.openPanel` and the devtools page's runtime listener for it are deleted; `showPanel`/`deliverOpen` stay for `inspectAurelia()`.
- Resources detail: the three facts are written in the template (no `facts` array, no repeat); the `dd` rows are flex rows with the same min height, so the button never changes the row's height or position.

## Capabilities

### Modified Capabilities
- `elements-sidebar`: remove the panel link requirements; frames notice text.
- `component-inspector`: in-pane links select in the pane.
- `frame-selection`: scenarios that used the link.
- `resources-tab`: facts rows keep their place.

## Impact

Deleted code: `sidebar-app.ts` `openPanel`, `openFrames`, `panelNote`, `panelFallback`, `openPanelLabel`; `sidebar-app.html` bar; `.open-panel-*` CSS; `state-notice` `openFrames` bindable and button; `sidebar-debug-host.ts` `openPanel` and `sendToDevtoolsPage` if unused after; the pane branch of the `devtools.ts` `au-devtools:open-panel` listener; `e2e/tests/open-in-aurelia-panel-devtools.spec.ts` and the link parts of `iframe-apps-devtools.spec.ts`, `sidebar.spec.ts`, `tests/sidebar-app.spec.ts`, `tests/state-texts.spec.ts`; user guide and Antora `elements-pane.adoc`. Changed: `inspector-view.ts` `selectById`, `sidebar-app.html` binds `select-component`; `resources-tab.ts|html|css`. v1: same as v2. No new dependency, permission or pre-hook byte.
