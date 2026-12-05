## ADDED Requirements

### Requirement: Pending badges
A pending row SHALL show the badge "pending <s> s" (one decimal, updated every second while any row is pending) with the title "Activation has not finished for <s> s. A lifecycle hook (binding, attaching, loading …) is still waiting.", or "pending" with the title "Activation has not finished." when the start is unknown. Badges SHALL change on the pending events without a tree reload.

#### Scenario: Pending then settled [e2e]
- **WHEN** the user clicks the fixture's "Show slow panel", `slow-panel` waits in `binding()`, and the user then clicks "Finish loading"
- **THEN** its row shows a "pending" badge, which is gone after the click

### Requirement: Promise branch badge
A `promise` template controller row SHALL show its branch ("pending", "resolved", "rejected") with the title "Promise state as shown by promise.bind".

#### Scenario: Promise row [e2e]
- **WHEN** the fixture's `promise.bind` block is waiting and then resolves
- **THEN** its row shows "pending", then "resolved"

### Requirement: Pending only toggle
The Components toolbar SHALL have a toggle "Pending only" (`aria-label` "Show only components with pending activations", `aria-pressed`). On, the tree SHALL show only pending rows and their ancestors; with none it SHALL say "No pending activations. Every component has finished activating.". On Aurelia 1 the toggle SHALL be disabled with the title "Pending activations need Aurelia 2.".

#### Scenario: Filter keeps ancestors [unit]
- **WHEN** "Pending only" is on and only `slow-panel` is pending
- **THEN** the tree shows `slow-panel` and its ancestors and no other rows

#### Scenario: Aurelia 1 [unit]
- **WHEN** the Components tab shows an Aurelia 1 app
- **THEN** "Pending only" is disabled with the title "Pending activations need Aurelia 2."
