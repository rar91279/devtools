# Design

## Context

HEAD `d4e7f20` (names binding, lines not). Seven `dblclick.trigger`s: `tree-view.html` `open(row.id)` (Components and Messaging trees pass `onOpen`), `messaging-tab.html` `runPrimary`, `router-tab.html` `prefill`, `store-tab.html` `jump`, `timeline-tab.html` `goToComponent` (Alt+Enter already), `property-list.html` `editRow`, `split-pane.html` `reset`.

## Decisions

**D1 Inventory first.** Task 1.1 fills this table on the starting commit: handler, what it does, the visible control that does the same (if any), the key (if any), and the decision.

| Handler | Does | Visible control | Key | Decision |
| --- | --- | --- | --- | --- |
| `tree-view` `open(row.id)`, Components tree | Selects the component and reveals its element in Elements | Inspector header Reveal in Elements panel (in the ⋯ menu when narrow) | Alt+Enter on the row; Alt+E in the inspector | Keep as a shortcut |
| `tree-view` `open(row.id)`, Messaging tree | Selects the channel or signal and moves focus to its first subscriber | The subscriber list in the detail (click a row, or Tab into it) | Alt+Enter on the row | Keep as a shortcut |
| `messaging-tab` `runPrimary` | Signal subscriber: Select in Components; channel subscriber: Open in Sources | Select in Components / Open in Sources in Subscriber actions | Alt+Enter on the row; Alt+C / Alt+O | Keep as a shortcut |
| `router-tab` `prefill` (on a wrapper around the whole Routes tree) | Copies the selected route's path into Navigate to path and focuses it | Use in Navigate in the route detail | none | Gap: the Routes tree gets `onOpen`, so Alt+Enter on a route (and a double-click on a route row, as in the other trees) selects it and runs Use in Navigate. The wrapper's double-click goes, so a double-click on empty space below the routes no longer fills the field |
| `store-tab` `jump` | Jump to state for the row | Jump to state in the detail | Enter on the row | Keep as a shortcut |
| `timeline-tab` `goToComponent` | Selects the row's component in Components | The component link in Event detail | Alt+Enter on the row | Keep as a shortcut |
| `property-list` `editRow` | Edits the value | Edit value in the row's ⋯ menu | Enter or F2 on the row | Keep as a shortcut |
| `split-pane` `reset` | Resets the split to its default size | The divider itself (DevTools convention, D3) | Enter on the focused divider (Home and End stay the ARIA limits) | Keep; D3 needs no new key |

**D2 Rule.** Visible control and key exist: keep the double-click as a shortcut (ASK USER default). Missing control: add one in the row's detail or action area with the glossary's words (`design-constraints.md` §10: "Select in Components", "Show in <Tab>", Open in Sources / Open in editor at the right end in `open-actions`). Missing key: Enter on the focused row, or Alt+Enter where the tab already uses Enter for something else. A double-click that means something different from the same gesture in another tree is aligned to the common meaning or dropped.

**D3 Split pane.** Double-click on the divider resets the split (DevTools convention) and stays; if the divider has no key for it, Home on the focused divider resets.

**D4 Guide.** "Keyboard shortcuts" gets a "Double-click" list: each gesture, its visible control and its key.

## Measurement

Not a recording path.

## Risks

- Adding a control to a dense row; prefer the detail pane where the tab has one.
