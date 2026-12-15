## Context

Contracts: architecture section 4. `OpenPanelMessage` in `types.ts` stays (used by `inspectAurelia()`); no new type.

## Decisions

**D1 Remove, do not reword.** Rewording to "Select in Aurelia panel" would keep a control whose effect is invisible until the user switches tabs and is already done by Follow Elements selection. No Chrome API switches DevTools panels from a sidebar pane (checked: `ExtensionPanel.show()` needs a DevTools-dispatched gesture; `chrome.devtools.panels` has no other). Removal follows the button rule (no actions that do not do what they say).

**D2 In-pane links.** `sidebar-app.html` binds `select-component.bind="selectInPane"` on `inspector-view`; the shell's `selectInPane = (id) => this.debugHost.selectComponentByKey(id)`, the path the picker uses, which works with Follow on or off and across frames (the key carries the frame). `selectById` keeps only the `selectComponent` call and the "gone" announcement. Data flow's pending focus (`pendingFlowFocus`) works in the pane too since `selectComponent` is now set.

**D3 Resources facts.** Template: three `dt`/`dd` pairs bound to `selected.className`, `selected.containerLabel`, `selected.aliases` (a getter `aliasesText`), the button `if.bind="showServicesLink"` (getter: `version === 2 && !!selected.containerId`). CSS: `.resources-facts dd { display: flex; align-items: center; min-height: 20px; gap: var(--space-3) }`, the button loses its margin. `refresh()` sets `rows` and `version` before Aurelia flushes (one task), so no intermediate render.

## Risks

- Users who used the bar to jump to the panel: the Aurelia tab is one click away and shows the same component (Follow on). The guide says so.

## Results

(filled by the developer)
