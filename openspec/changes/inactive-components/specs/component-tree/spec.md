## ADDED Requirements

### Requirement: Cached components in the snapshot
When the tree snapshot is asked with the cached option, the hook SHALL also yield the controllers a template controller keeps in a deactivated, cached view, marked `inactive: true`, parented to that template controller and yielded once. Cached views are an Aurelia 1 `if` with `cache` on and `showing` false, and Aurelia 2 `if`/`else`, `switch` case and `promise` branch views that are not active.

#### Scenario: Aurelia 1 cached if [unit]
- **WHEN** a v1 `if` with `cache` on has `showing` false and keeps its view, and the snapshot is asked with the cached option
- **THEN** the view's controllers are yielded with `inactive: true` under the `if`

#### Scenario: Aurelia 1 without cache [unit]
- **WHEN** the v1 `if` has `cache` false
- **THEN** nothing under it is yielded

#### Scenario: Aurelia 2 else showing [unit]
- **WHEN** a v2 `If` shows its `elseView` and keeps its `ifView`
- **THEN** the `ifView` controllers are yielded once with `inactive: true` and the `elseView` controllers as active

### Requirement: Cached controllers stay out of other walks
Without the cached option the snapshot SHALL be unchanged, and the ids walk, tree-changed, Check for leaks and Memory SHALL never include cached controllers.

#### Scenario: Option off [unit]
- **WHEN** the snapshot is asked without the cached option
- **THEN** it equals the snapshot of the starting commit for the same controllers

#### Scenario: Ids walk unchanged [unit]
- **WHEN** `collectIds` runs over an app with a cached view
- **THEN** no cached controller's id is in the result
