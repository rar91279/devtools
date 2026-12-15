## ADDED Requirements

### Requirement: Pane height follows its content
The Elements panel's Aurelia pane SHALL set its height to its content height through `pane.setHeight`, at least 200 px and at most the DevTools window height (`min(<n>px, 100vh)`), updated at most once per animation frame when the content height changes by 4 px or more. A report from another DevTools window SHALL be ignored.

#### Scenario: Tall content [e2e]
- **WHEN** the Elements pane shows `user-card` with its sections expanded, on the v2 and the v1 fixture
- **THEN** the pane iframe is taller than 200 px and shows its content without an inner scrollbar while the DevTools window has room

#### Scenario: Little content [unit]
- **WHEN** the pane reports a content height of 80 px
- **THEN** the devtools page calls `setHeight('min(200px, 100vh)')`

#### Scenario: No loop [unit]
- **WHEN** the pane reports the same height twice, or a change below 4 px
- **THEN** `setHeight` is called once

#### Scenario: Other window [unit]
- **WHEN** a report carries another inspected tab id
- **THEN** `setHeight` is not called
