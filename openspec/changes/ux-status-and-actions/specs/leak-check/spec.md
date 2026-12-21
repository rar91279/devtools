## MODIFIED Requirements

### Requirement: Check results
While checking the guide SHALL say "Collecting garbage and counting…". With no leak it SHALL say "No leaks found. Everything the second round trip removed was freed." Otherwise it SHALL show "<n> removed components are still in memory" and one row per name, "<name>" for one instance and "<name> (<count> instances)" for more, with its reasons, then "Log to console" (see "Weak console log"), "Open in Sources" and "Open in editor" (the class through the Settings editor) at the row's end, in that order.

#### Scenario: Leaky fixture [e2e]
- **WHEN** on the v2 fixture with `?leak` the user presses Start, toggles the leaky panel twice, Next, toggles it twice and Check in real DevTools
- **THEN** a row for `leaky-panel` lists `Still listening on window for "resize" (added in attached())`

#### Scenario: No leak [e2e]
- **WHEN** the same steps run without `?leak` toggling `toggled-panel`
- **THEN** the guide says "No leaks found. Everything the second round trip removed was freed."

#### Scenario: Action order [unit]
- **WHEN** a leak row is shown
- **THEN** its "Log to console" button comes before its "Open in Sources" button in DOM order
