# Design

## Context

HEAD `d4e7f20` (names binding, lines not). Seven `dblclick.trigger`s: `tree-view.html` `open(row.id)` (Components and Messaging trees pass `onOpen`), `messaging-tab.html` `runPrimary`, `router-tab.html` `prefill`, `store-tab.html` `jump`, `timeline-tab.html` `goToComponent` (Alt+Enter already), `property-list.html` `editRow`, `split-pane.html` `reset`.

## Decisions

**D1 Inventory first.** Task 1.1 fills this table on the starting commit: handler, what it does, the visible control that does the same (if any), the key (if any), and the decision.

| Handler | Does | Visible control | Key | Decision |
| --- | --- | --- | --- | --- |
| (filled by task 1.1) | | | | |

**D2 Rule.** Visible control and key exist: keep the double-click as a shortcut (ASK USER default). Missing control: add one in the row's detail or action area with the glossary's words (`design-constraints.md` §10: "Select in Components", "Show in <Tab>", Open in Sources / Open in editor at the right end in `open-actions`). Missing key: Enter on the focused row, or Alt+Enter where the tab already uses Enter for something else. A double-click that means something different from the same gesture in another tree is aligned to the common meaning or dropped.

**D3 Split pane.** Double-click on the divider resets the split (DevTools convention) and stays; if the divider has no key for it, Home on the focused divider resets.

**D4 Guide.** "Keyboard shortcuts" gets a "Double-click" list: each gesture, its visible control and its key.

## Measurement

Not a recording path.

## Risks

- Adding a control to a dense row; prefer the detail pane where the tab has one.
