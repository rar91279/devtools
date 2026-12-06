## ADDED Requirements

### Requirement: Store toolbar without Reset
The Store toolbar SHALL not offer a Reset action, and Shift+R SHALL do nothing. Going back to the initial state SHALL be done by selecting `@init` and using Jump to state.

#### Scenario: No reset [unit]
- **WHEN** the Store toolbar renders and the user presses Shift+R in the tab
- **THEN** there is no "Reset" button and no `storeReset` call

### Requirement: Filter shows matching actions
A "Filter actions" field with the `.*` toggle (remembered as `au-devtools.filter-regex.store`) SHALL show only the rows whose label matches. It SHALL change what is shown, not what is recorded. Row 0 SHALL always stay, an invalid pattern SHALL hide nothing, and keyboard navigation SHALL move over the shown rows only. There SHALL be no "Hide matching" toggle.

#### Scenario: Show only increments [unit]
- **WHEN** the log has `increment`, `addItem` and `increment` and the filter is `incr`
- **THEN** the log shows both `increment` rows and row 0, and no "Hide matching" button exists

### Requirement: Store select only with several stores
With two or more stores the tab SHALL show a select labelled "Store"; with one store it SHALL show no store name. The tab SHALL select `default` when present, else the first store.

#### Scenario: Single store [unit]
- **WHEN** the snapshot lists only `default`
- **THEN** no "Store" select and no "Store: default" text is shown

#### Scenario: Switching stores [unit]
- **WHEN** the snapshot lists `default` and `cart` and the user selects `cart`
- **THEN** the host is asked for the `cart` snapshot and the log is labelled "Actions for store cart"

### Requirement: Current row in words
The row whose state the page holds SHALL have `aria-current="true"` and a visible "current" label, and its accessible name SHALL contain "current state". Rows after it SHALL be muted, named "after current state", and stay in the log. Show in Timeline SHALL not be rendered for `@init`.

#### Scenario: After a jump back [unit]
- **WHEN** the page is at row 1 of 3
- **THEN** row 1 shows "current", rows 2 and 3 are muted and named "after current state"

### Requirement: Store empty text
With only `@init`, the log SHALL show `@init` and "Only the initial state so far. Actions the app dispatches appear here.". Without a store the tab SHALL show "No store found" with one line naming `@aurelia/state` on Aurelia 2 and `aurelia-store` on Aurelia 1.

#### Scenario: Only init [unit]
- **WHEN** the snapshot has only `@init`
- **THEN** the log shows `@init` and "Only the initial state so far. Actions the app dispatches appear here."

#### Scenario: Aurelia v1 without aurelia-store [unit]
- **WHEN** the detected version is 1 and the snapshot has `status: 'none'`
- **THEN** the tab shows "No store found" with help that names `aurelia-store`

## REMOVED Requirements

### Requirement: Reset
**Reason**: A one-click, one-key action that replaced the app's state without confirmation, with an ambiguous label (W3).
**Migration**: Select `@init` and use Jump to state (Enter).

### Requirement: Filter actions
**Reason**: Replaced by "Filter shows matching actions" without "Hide matching".
**Migration**: Type a pattern that matches the wanted actions.

### Requirement: Store picker
**Reason**: Replaced by "Store select only with several stores".
**Migration**: None.

### Requirement: Current-state marker
**Reason**: Replaced by "Current row in words" (no `*`).
**Migration**: None.

### Requirement: Empty states
**Reason**: Replaced by "Store empty text"; the old text contradicted the `@init` row.
**Migration**: None.
