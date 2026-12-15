## ADDED Requirements

### Requirement: Pane height follows its content
In the stacked Sources sidebar (a wide DevTools window, or Panel layout set to horizontal) the Aurelia pane SHALL set its section height to its content height through `pane.setHeight`, at least 200 px and at most the DevTools window height (`min(<n>px, 100vh)`), updated when the content height changes by 4 px or more. In the tabbed Sources sidebar the pane keeps filling its tab. "Shows the Bindables rows at a pause without scrolling the pane" SHALL keep passing.

#### Scenario: Pause with user-card in the stacked sidebar [e2e]
- **GIVEN** DevTools with `sidebar-position` set to `right`, `user-card` selected in the panel and the page paused in the counter's `increment`
- **WHEN** the Aurelia section in the Sources sidebar is expanded, on the v1 and the v2 fixture
- **THEN** the pane iframe is taller than 200 px and as tall as its content (within 2 px), capped at the DevTools window height

#### Scenario: Little content [unit]
- **WHEN** the pane content is 80 px tall
- **THEN** the devtools page calls `setHeight('min(200px, 100vh)')`

#### Scenario: No loop [unit]
- **WHEN** the content height repeats, or changes by less than 4 px
- **THEN** `setHeight` is not called again
