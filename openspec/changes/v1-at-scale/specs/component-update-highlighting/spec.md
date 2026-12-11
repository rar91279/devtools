## MODIFIED Requirements

### Requirement: Aurelia 1 update owner
On Aurelia 1 an update SHALL count on the nearest custom-element controller whose view, or a template-controller view below it, holds the binding. A binding with no known owner SHALL cause one re-index on the next tree change and SHALL NOT be counted until it has an owner. When no tree change follows, because the added views hold no component (for example plain `repeat` rows), the miss itself SHALL cause the re-index, at most once per tree-change generation.

#### Scenario: Repeat view [unit]
- **WHEN** a binding inside a `repeat` view below `user-list` updates
- **THEN** the count is recorded on `user-list`

#### Scenario: Unknown binding [unit]
- **WHEN** a binding not in the owner map updates
- **THEN** nothing is counted and the next tree change re-indexes once

#### Scenario: Plain repeat row added while tracking [unit]
- **WHEN** Track updates is on, a plain `repeat` row without a component is added below `message-log` without a tree change, and that row's binding updates twice
- **THEN** the hook re-indexes once and the second update counts on `message-log`
