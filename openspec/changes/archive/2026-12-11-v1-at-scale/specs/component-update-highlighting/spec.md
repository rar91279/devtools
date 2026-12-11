## MODIFIED Requirements

### Requirement: Aurelia 1 update owner
On Aurelia 1 an update SHALL count on the nearest custom-element controller whose view, or a template-controller view below it, holds the binding. A binding with no known owner SHALL cause one re-index on the next tree change and SHALL NOT be counted until it has an owner.

#### Scenario: Repeat view [unit]
- **WHEN** a binding inside a `repeat` view below `user-list` updates
- **THEN** the count is recorded on `user-list`

#### Scenario: Unknown binding [unit]
- **WHEN** a binding not in the owner map updates
- **THEN** nothing is counted and the next tree change re-indexes once

## ADDED Requirements

### Requirement: Aurelia 1 rows without a tree change
On Aurelia 1, when added views hold no component (for example plain `repeat` rows) and no tree change follows, a miss on a binding whose target is in the document SHALL re-index at once, at most once per task, and a binding still unknown after that walk SHALL cause no other.

#### Scenario: Plain repeat row added while tracking [unit]
- **WHEN** Track updates is on, three plain `repeat` rows without a component are added below `user-list` without a tree change, and each row's binding updates
- **THEN** the hook re-indexes once and each update counts on `user-list`
