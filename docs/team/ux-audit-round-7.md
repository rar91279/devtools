# UX and DevEx audit, round 7

Audit of the Aurelia panel (`src/panel`), the Elements pane (`src/sidebar`), the user guide, the Antora pages and the docs screenshots, done on 2026-12-05 on `feat/aurelia-panel`. No code was changed.

Round 7 goals: better UX and DevEx, plainer words, clear empty and error states, fewer dead ends, discoverable actions, and interoperation with the other DevTools panels and with Chrome Workspaces. When the extension navigates to code it should prefer the workspace file (the local file mapped in Sources), then the source-mapped file, then the bundle.

The two items already planned in `backlog.md` (Open in Sources and Open in editor for lifecycle hooks; Settings as a separate page) are not repeated here. Findings that change them are marked "affects backlog item 1/2".

Findings are ranked by user impact. Each has the problem, where it is, a proposed change and the UI copy. "Spike" means a Chrome behaviour needs checking before building.

---

## 1. Open in Sources ignores the workspace and the source map it already knows (high)

**Problem.** There are two separate code-navigation paths:

- Open in Sources calls `inspect(fn)` (`sidebar-debug-host.ts`, `inspectSource`), or `openResource(url)` with the *bundle* position of an error or subscribe site (`openSite`). DevTools then decides what to show: the bundle, the source-mapped file, or the workspace file if the user connected a folder and DevTools bound it.
- Open in editor runs the extension's own `SourceLocator`, which decodes the source map and knows the original file and line.

So the extension already knows the original file and line, but Open in Sources does not use them. Users with a workspace often land in the compiled file, or in the read-only `webpack://` copy instead of the editable file on disk. The troubleshooting page says "Open in Sources shows compiled code", which shows this is a known complaint.

**Proposed change.** One "go to code" resolver for every Open in Sources button (component header, error rows, Timeline sites, Router hooks and fallback, Messaging subscribers, and the lifecycle hooks from backlog item 1):

1. Find the original position with the existing `SourceLocator` (same as Open in editor).
2. **Workspace:** if a workspace root is known (finding 2) and the original path is inside it, call `chrome.devtools.panels.openResource('file:///<root>/<relative>', line, column)`. DevTools opens the file-system copy, which is editable and saves to disk.
3. **Source map:** otherwise call `openResource(<original source URL>, line, column)`, using the URL the map names (`webpack:///src/...`, `/src/...` for Vite).
4. **Bundle:** otherwise fall back to today's `inspect(fn)` or bundle-position `openResource`.

Tell the user which one was used, in the announcer and in the tooltip after the click. That turns "why am I in the bundle?" into a clear next step.

**UI copy.**
- Announcer and tooltip after the click: `Opened src/user-card.ts:12 (workspace)`, `Opened src/user-card.ts:12 (source map)`, `Opened app.bundle.js:4031 (bundle, no source map found)`.
- After a bundle fallback, add a one-time hint under the header with a link: `Showing compiled code. Turn on source maps in your build to see your own file.` Link: `How to fix this`, pointing to troubleshooting.

**Spikes.**
- Does `openResource` with a `file:///` URL find a Workspace file-system file? `Workspace.uiSourceCodeForURL` searches every project, so it should.
- Does the `openResource` callback report "not found" in current Chrome? If it does not, check that the workspace file exists first (finding 2 gives the root, and `getResources` lists the network side).

Affects backlog item 1: build the lifecycle hook actions on this resolver, not on `inspect()`.

## 2. Project root is typed by hand, but the dev server may already publish it (high)

**Problem.** Open in editor does nothing until the user types a Project root (`editor-opener.ts`: `NO_PROJECT_ROOT`). The first click opens Settings at an empty field. Chrome's Automatic Workspace Folders already define this root: the dev server serves `/.well-known/appspecific/com.chrome.devtools.json` with `workspace.root`. `roadmap.md` only *documents* this file. The extension never reads it.

**Proposed change.**
- When DevTools attaches to a `localhost` or `127.0.0.1` origin, read `/.well-known/appspecific/com.chrome.devtools.json` from the page with `inspectedWindow.eval` and `fetch` on the same origin. This needs no new permission.
- If Project root is empty, use `workspace.root` as the default value, but do not write it to `localStorage` until the user changes it.
- Show where the value came from in Settings. Finding 1 then uses the same root for the workspace step.
- If the JSON exists but Sources has no connected folder for it, show the hint below. Chrome asks the user to click Connect, and the extension cannot do that for them.

**UI copy (Settings > Editor).**
- Under Project root when the value comes from the dev server: `From your dev server (com.chrome.devtools.json).` Button: `Use a different folder`.
- When the JSON is found but no root is set: `Your dev server publishes a workspace folder: C:\dev\my-app.` Button: `Use this folder`.
- Workspace hint (Settings and the post-click tooltip): `To edit files on disk from Sources, connect the folder in Sources > Workspace.` Link: `Learn more`.
- Replace `NO_PROJECT_ROOT` with: `Open in editor needs your project folder. Set it in Settings, or add a workspace file to your dev server.`

Affects backlog item 2: the Settings page needs a row for this.

## 3. Navigation errors are dead ends (high)

**Problem.** `NAV_ERRORS` in `inspector-view.ts` says `Could not open in Sources`, `Could not open in editor`, `Could not reveal in Elements` and `Could not scroll into view`, with no reason and no next step. Messaging only announces `Could not open X in Sources`. The Router shows `...: not found`. `troubleshooting.adoc` lists "Open in Sources stays enabled for an Aurelia 2 hook that cannot report the component class" as a known limitation, which is a button that always fails. `NOT_FOUND` ("Could not find this code in the page's scripts.") gives no next step either. `Several files match X: a, b, c` shows a list nobody can click.

**Proposed change.** Every navigation failure keeps its reason, gives one next step, and has a "Why?" link to the matching troubleshooting entry. Disable the button in advance when the reason is known (the hook cannot report the class). When several files match, list them as buttons.

**UI copy.**
- Class not reported: button disabled, tooltip `This Aurelia version does not report the component class, so there is nothing to open.`
- Not found: `Could not find user-card's code in the loaded scripts. Reload the page with DevTools open, or check that source maps are on.` Link: `Why?`
- Several matches: `Several files are named user-card. Pick one:`, then one button per file (`src/users/user-card.ts`).
- Editor launch failed: `Could not reach WebStorm. Is it running with this project open?` Link: `Check the editor settings`.
- Element gone (Reveal or Scroll): `This component is no longer on the page.` Button: `Select parent`, the same action the Components tab already has.

## 4. Values in one tab do not link to the tab or panel that owns them (high)

**Problem.** Some links exist: Timeline to Components and Messaging, Profiler to Components, Router to Components, Messaging to Components, the inspector to Services (whole container only), and the pane to the panel. Many other things are shown as plain text where the user's next step is in another tab or panel:

| Where | Shown as text | Should go to |
|---|---|---|
| Inspector > Dependency injection > Injected | each dependency | Services, with that registration selected |
| Inspector > Container hierarchy | owner names | Components, with the owner selected |
| Inspector > Route | current route path | Router, with the route selected |
| Inspector > Slots | `projected` | Elements, with the projected nodes revealed |
| Timeline > DOM event | event target | Elements, with the target revealed |
| Timeline > Navigation row | path | Router, with the route or history entry selected |
| Timeline > Error or event stack | `<pre>` stack | Sources or editor, for each frame |
| Profiler > component | name | Sources or editor (class), not just Components |
| Services > selected service | name | Sources or editor (class), Console (Log instance) |
| Store > action | label | Timeline, with the same moment selected (if the Store layer exists) |
| Pane > "1 early event" | text | Panel > Timeline |

**Proposed change.** Use the same small link-button and the same verbs everywhere (finding 6). Each link selects the target and moves focus there, as `showListeners()` and `goToComponent()` already do.

**UI copy.** `Show in Services`, `Select owner`, `Show in Router`, `Reveal in Elements`, `Open in Sources`, `Open in editor`, `Log to console`, `Show in Timeline`. Stack frames: each frame is a link labelled with its file and line (`user-card.ts:12`), with `aria-label="Open user-card.ts line 12 in Sources"`.

## 5. Aurelia 1 users see tabs that only say "Not supported" (medium-high)

**Problem.** The tab bar shows all eight tabs for Aurelia 1 apps (`PANEL_TABS` is not filtered). Profiler and Messaging then show a notice, `Not supported in this version` / `The Profiler supports Aurelia 2.`. Router and Timeline are only partly supported. The user finds this out tab by tab.

**Proposed change.** On Aurelia 1, keep the tabs but mark the ones that do not work as unavailable in the tab bar, and say so in the tooltip. Rewrite each notice so it says what to use instead.

**UI copy.**
- Tab tooltip: `Profiler: needs Aurelia 2. This page runs Aurelia 1.`
- Profiler notice: heading `The Profiler needs Aurelia 2`, text `This page runs Aurelia 1. The Timeline shows its navigations, event bus messages and errors.`, button `Open Timeline`.
- Messaging notice: heading `Messaging needs Aurelia 2`, text `Aurelia 1 event aggregator messages appear in the Timeline's Event bus layer.`, button `Open Timeline`.

## 6. The same action has different names in different tabs (medium)

**Problem.**
- Selecting a component: `Select in Components` (Router, Timeline tooltip), `Show in Components` (Profiler), `Select component` (Messaging).
- Going to Services: `Show container` (icon, Alt+S) and `Open in Services` (button in the DI section).
- Logging: `Log to console`, `Log payload`, `Logged to console`.
- Loading text: `Loading routes...` and `Loading services...` use three dots, while `Looking for components…` uses the ellipsis character.
- Filter placeholders: `Filter`, `Find component`, `Find route`, `Filter actions`, `Filter properties`.
- Clear: Ctrl+L in the Timeline, Ctrl+K in the Store, no shortcut in Messaging or the Profiler.
- Version label: `Aurelia 2` in the pane, plain `Aurelia` in the panel screenshot (no version known yet). It should match or be hidden.

**Proposed change.** Add a short glossary to `design-constraints.md` and follow it:
- `Select in Components` for every jump to a component.
- `Show in <Tab>` for every other jump to an Aurelia tab.
- `Reveal in Elements`, `Open in Sources`, `Open in editor`, `Log to console`.
- `Loading …` with the `…` character.
- `Filter <things>` for a list filter and `Find <thing>` for tree search.
- Ctrl+L for Clear in every recording tab, the same key as the DevTools Console. Keep Ctrl+K as an alias in the Store for one release.

## 7. Icon-only header actions are hard to tell apart (medium)

**Problem.** The inspector header (both screenshots) has five icon buttons, `‹›`, `{}`, a copy icon, `>_` and a container icon, then `…`. Reveal in Elements (`‹›`) and Open in Sources (`{}`) look alike. Open in editor, the action with the most DevEx value, exists only in the `…` menu. Names appear only on hover, so a new user has to hover each icon to learn it.

**Proposed change.**
- Show Open in editor as its own icon (a pencil) next to Open in Sources.
- Move Copy as JSON into the `…` menu.
- When the panel is wide (container query, as the toolbars already do), show text labels next to the Elements, Sources and Editor icons.
- In the `…` menu, show each item's shortcut on the right, as Chrome menus do.

**UI copy.** Labels `Elements`, `Sources`, `Editor`. Menu items `Reveal in Elements  Alt+E`, `Open in Sources  Alt+O`, `Open in editor  Alt+Shift+O` (new shortcut, see finding 9).

## 8. Messages written in framework terms (medium)

**Problem.** Several messages assume the user knows Aurelia internals:
- Messaging: `No event aggregator. Nothing in this app has resolved IEventAggregator.`
- Messaging: `No signals. ISignaler is created by the first & signal binding.`
- Messaging: `No channels. Nothing has called ea.subscribe yet.`
- Pane: `1 early event` and `n dropped (buffer limit)`.
- Store tab: `Branch: later actions were on the previous timeline`.
- Live updates: `Live updates unavailable; refreshing every 500ms.`
- Tree badges `tc` and `attr` (they have tooltips, so lower priority).

**Proposed copy.**
- `No event aggregator yet. Aurelia creates it the first time the app injects IEventAggregator.`
- `No signals yet. They appear after the first binding that uses & signal.`
- `No channels yet. They appear when the app subscribes to a message.`
- Pane: `1 event happened before DevTools opened.` Link: `Show in Timeline`. With drops: `12 events happened before DevTools opened; 3 older ones were not kept.`
- Store: `Earlier branch: you jumped back and dispatched again, so these actions are no longer on the current path.`
- `Changes are polled every 0.5 s because live updates are not available on this page.`

## 9. Shortcuts cannot be found from inside the extension (medium)

**Problem.** About 30 shortcuts are listed only in `shortcuts.adoc` and the user guide. In the UI they appear in some tooltips and in `aria-keyshortcuts`, but there is no place inside DevTools that lists them all. Open in editor has no shortcut.

**Proposed change.**
- Add a `Keyboard shortcuts` section to the Settings page (backlog item 2). Generate it from the same table the docs use, so the two do not drift.
- Pressing `?` (Shift+ß on de-DE, so match `event.key === '?'`) outside text fields opens Settings at that section.
- Add `Alt+Shift+O` for Open in editor wherever Alt+O opens Sources.

**UI copy.** Section heading `Keyboard shortcuts`. Footer link in Settings: `All shortcuts and docs`.

Affects backlog item 2.

## 10. "No Aurelia app" notices give few next steps (medium)

**Problem.** `state-notice.ts`: `not-found` says `This page has not started an Aurelia app. Apps started later are picked up automatically.`. It gives no help for the common causes: the app runs in an iframe, it is a production build that removed the hook, or it was opted out. The pane has no frame chooser, which only the panel has.

**Proposed change.** Add up to three short checks and a troubleshooting link. In the pane, when the page has frames, add a link that opens the panel's frame chooser.

**UI copy.**
- Heading `No Aurelia app on this page yet`.
- Text `It is picked up automatically when it starts.`
- List:
  - `App in an iframe? Choose the frame in the Aurelia panel.`
  - `Production build? Some builds remove the DevTools hook.`
  - `Started before the extension was installed? Reload the page.`
- Link `Troubleshooting`.

## 11. Toolbars are laid out differently in each tab (medium-low)

**Problem.** Each tab orders its toolbar controls differently:
- Components: filter, count, step buttons, Clear counts, Refresh.
- Services: chips, Refresh, filter, regex.
- Messaging: filter, regex, Framework chip, Clear or Refresh.
- Timeline: Record, Clear, Reload and record, filter, regex, then layers.
- Store: Dispatch, Reset, Clear, filter, regex, Hide matching.

Refresh is an icon button in some tabs and missing in Router and Store, which poll. Section headers in the Services detail are `div tabindex="-1"` and cannot collapse, while every other section header is a toggle button.

**Proposed change.** Use one order everywhere:
1. Recording or primary actions (Record, Dispatch).
2. Clear.
3. Filter field with its regex toggle.
4. Category chips.
5. Spacer.
6. Count.
7. Refresh.

Use the same icon and the same tooltip wording `Reload <things> from the page`. Make the Services detail sections collapsible buttons like the others. A screenshot pass after the change keeps the docs current.

## 12. Evaluate duplicates the Console without linking to it (low)

**Problem.** The inspector's Evaluate section runs expressions against the component. The result is a `<pre>` that cannot be expanded, logged or stored. The Console already has the component as `$au0`, with a better object viewer.

**Proposed change.**
- Add `Log to console` next to Run.
- Show a hint under the field that points to the Console with the right `$auN` reference.
- Keep Evaluate for quick checks.

**UI copy.** Hint `For a full object viewer, use the Console: $au0 is this component.` Button `Log result to console`.

## 13. Aurelia state is not visible while debugging in Sources (low, new interop idea)

**Problem.** When the debugger pauses in Sources, the user has to switch to Elements or the Aurelia panel to see component state.

**Proposed change.** Add an "Aurelia" sidebar pane in Sources with `chrome.devtools.panels.sources.createSidebarPane`. It needs no new permission. It reuses `DevtoolsShell` and `inspector-view` in compact mode and shows the last selected component. Sources has no selection API, so it cannot follow the paused frame. Say so in the pane.

**UI copy.** Empty state `Shows the component last selected in the Aurelia panel or the Elements pane.`

**Spike.** Check whether `inspectedWindow.eval` reads live values while the page is paused.

---

## Checked and not proposed

- **Network.** No extension API opens the Network panel with a filter or selects a request. Linking lazy-route chunk loads to Network is not possible without `chrome.debugger`, which the project rules exclude.
- **Console filtering.** There is no API to filter the Console. The existing Show Console shortcut forwarding is the most the extension can do.
- **Elements context menu ("Inspect Aurelia component").** Needs the `contextMenus` permission and works only on the page, not inside Elements. The picker (Alt+P) already covers this.
- **Chrome `options_page` for Settings.** Rejected in backlog item 2.
