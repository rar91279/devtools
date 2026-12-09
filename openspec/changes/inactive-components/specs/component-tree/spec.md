## ADDED Requirements

### Requirement: Cached components in the snapshot
With the cached option, the tree snapshot SHALL also yield the controllers in a template controller's deactivated, cached view, marked `inactive: true`, once, under that template controller. Cached views: an Aurelia 1 `if` with `cache` on and `showing` false; Aurelia 2 `if`/`else` (not with `cache` false), `switch` case and `promise` branch views that are not active. No other template controller, such as `repeat`, is read.

#### Scenario: Aurelia 1 cached if [unit]
- **WHEN** a v1 `if` with `cache` on has `showing` false and keeps its view, and the snapshot is asked with the cached option
- **THEN** the view's controllers are yielded with `inactive: true` under the `if`

#### Scenario: Aurelia 1 without cache [unit]
- **WHEN** the v1 `if` has `cache` false
- **THEN** nothing under it is yielded

#### Scenario: Aurelia 2 without cache [unit]
- **WHEN** a v2 `If` has `cache` false and still holds a deactivated `ifView`
- **THEN** nothing under it is yielded

#### Scenario: Aurelia 2 else showing [unit]
- **WHEN** a v2 `If` shows its `elseView` and keeps its `ifView`
- **THEN** the `ifView` controllers are yielded once with `inactive: true` and the `elseView` controllers as active

### Requirement: Cached components stay inspectable
While the last tree read listed a component as cached, the hook SHALL resolve its id for the inspector, although the controller is not active.

#### Scenario: Selecting a cached row [e2e]
- **WHEN** the setting is on and the user selects the cached `toggled-panel` row on either fixture
- **THEN** the inspector lists its properties

### Requirement: Cached controllers stay out of other walks
Without the cached option the snapshot SHALL be unchanged, and the ids walk, tree-changed, Check for leaks and Memory SHALL never include cached controllers.

#### Scenario: Option off [unit]
- **WHEN** the snapshot is asked without the cached option
- **THEN** it equals the snapshot of the starting commit for the same controllers

#### Scenario: Ids walk unchanged [unit]
- **WHEN** `collectIds` runs over an app with a cached view
- **THEN** no cached controller's id is in the result
