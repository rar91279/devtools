## ADDED Requirements

### Requirement: Aurelia 1 updates
While profiling an Aurelia 1 page, the hook SHALL time every binding `updateTarget` and record `update` spans per owning custom element, found through the Aurelia 1 binding index, as on Aurelia 2. An activity a v1 update opens SHALL be named "Updates".

#### Scenario: Click updates counter [unit]
- **WHEN** the profiler records on Aurelia 1 fakes and a binding in `counter`'s view runs `updateTarget`
- **THEN** the activity has one `update` span named `counter` with `count` 1

#### Scenario: Not patched while idle [unit]
- **WHEN** neither Track updates nor the profiler is on, on an Aurelia 1 page
- **THEN** no `updateTarget` prototype is wrapped by a tree change

### Requirement: Aurelia 1 templates
While profiling an Aurelia 1 page, the hook SHALL record a `compile` span "<name> template compiled" for each outermost `ViewCompiler.prototype.compile` call, `<name>` the view file name without extension, and a `render` span "<name> rendered" with the component id for each custom element view created by `HtmlBehaviorResource.prototype.create`, not including the view-model constructor. Template-controller views SHALL give no span. Stop SHALL restore every patched prototype.

#### Scenario: Compile once [unit]
- **WHEN** `compile` runs for `pages/report-page.html` and calls itself once for a nested part while recording
- **THEN** there is one `compile` span "report-page template compiled"

#### Scenario: Render named [unit]
- **WHEN** a v1 custom element `user-detail` is created while recording
- **THEN** there is one `render` span "user-detail rendered" with the component id of the controller created

#### Scenario: Template-controller view [unit]
- **WHEN** a `BoundViewFactory` creates a `repeat` item view while recording
- **THEN** no `render` span is added for that view

#### Scenario: Restore [unit]
- **WHEN** profiling stops
- **THEN** `ViewCompiler.prototype.compile`, `HtmlBehaviorResource.prototype.create` and `ViewFactory.prototype.create` are the originals again
