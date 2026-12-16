## Context

Contracts: architecture section 4. `OpenPanelMessage` in `types.ts` stays (used by `inspectAurelia()`); no new type.

## Decisions

**D1 Remove, do not reword.** Rewording to "Select in Aurelia panel" would keep a control whose effect is invisible until the user switches tabs and is already done by Follow Elements selection. No Chrome API switches DevTools panels from a sidebar pane (checked: `ExtensionPanel.show()` needs a DevTools-dispatched gesture; `chrome.devtools.panels` has no other). Removal follows the button rule (no actions that do not do what they say).

**D2 In-pane links.** `sidebar-app.html` binds `select-component.bind="selectInPane"` on `inspector-view`; the shell's `selectInPane = (id) => this.debugHost.selectComponentByKey(id)`, the path the picker uses, which works with Follow on or off and across frames (the key carries the frame). `selectById` keeps only the `selectComponent` call and the "gone" announcement. Data flow's pending focus (`pendingFlowFocus`) works in the pane too since `selectComponent` is now set.

**D3 Resources facts.** Template: three `dt`/`dd` pairs bound to `selected.className`, `selected.containerLabel`, `selected.aliases` (a getter `aliasesText`), the button `if.bind="showServicesLink"` (getter: `version === 2 && !!selected.containerId`). CSS: `.resources-facts dd { display: flex; align-items: center; min-height: 20px; gap: var(--space-3) }`, the button loses its margin. `refresh()` sets `rows` and `version` before Aurelia flushes (one task), so no intermediate render.

## Risks

- Users who used the bar to jump to the panel: the Aurelia tab is one click away and shows the same component (Follow on). The guide says so.

## Results

**Item 4, measured in headless Chrome on the v2 fixture (`resources-devtools` "keeps its place").** Before the fix the "Registered in" row was 4 px taller than the Class row, and the first tree change (Toggle Panel) replaced the Show in Services button with a new element under the pointer. After the fix both rows are the same height (within 1 px), and across 5 tree changes the button is the same element and its box does not move (0 px; the limit is 0.5 px). The unit test "keeps the Registered in row and its button across a refresh" failed before the fix: the `dd` was re-created when `refresh()` returned copies of the same rows.

**Item 6.** As planned (D1, D2). Beyond the plan:
- The Sources pane used the same dead panel path for its links, so it gets the same fix: `SourcesApp.selectInPane` remembers the linked component (so the next pause reads it again) and selects it there.
- The panel's runtime listener for `au-devtools:open-panel` is deleted too, since nothing sends that message any more; the panel still takes the open request the devtools page hands over for `inspectAurelia()`. The devtools page's `showPanel()` no longer waits 1 s for an answer that only the pane needed.
- Link labels read "Select <name>" in the panes and keep "Select <name> in Components" in the panel (`InspectorView.selectSuffix`).
- `selectComponentByKey` now resolves whether it found the component, so the panes announce "This component is no longer on the page. Select it again." for a gone one.
- Aurelia 1 containers name no owner, so the v1 e2e uses the Scope chain frame link ("Select app view-model") instead of an owner link.
- Specs `ui-states`, `component-tree-ui` and `devtools-panel` described the removed path, so the change carries deltas for them as well.
- The panel's own not-found notice now also reads "App in an iframe? Open the Aurelia panel to pick its frame." (shared component); before, it read "Show the frames in the Aurelia panel." there, so it pointed at itself before as well.

**Tests.** Unit: resources-tab, sidebar-app, inspector-view, inspector-reactivity, state-notice, state-texts, devtools-panel, sidebar-debug-host, panel-app, sources-app (758 pass). E2E: `pane-links-devtools` (new, 6 tests, failed 6/6 on the old build), `resources-devtools` (10), `iframe-apps-devtools`, `navigation-recovery-devtools`, `sidebar`, `panel`, `sources-pane-devtools`: all pass. The 30-run loop of "Elements pane in a same-origin iframe" was not repeated (single run passes).

**Manual checklist (all of the above ran headless only), in branded Chrome:**
- The Elements pane has no "Open in Aurelia panel" bar at the bottom.
- Select a nested component in Elements, open Internals > Dependency injection and click the owner link: the pane shows the owner. Repeat with Follow Elements selection off.
- Resources: select a resource registered in the root container, rest the pointer on "Show in Services" and change the page (Toggle Panel) a few times: the row does not move or flicker, and it is as tall as the Class row.
