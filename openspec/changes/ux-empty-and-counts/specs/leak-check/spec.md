## MODIFIED Requirements

### Requirement: Check results
While checking the guide SHALL say "Collecting garbage and counting…". With no leak it SHALL say "No leaks found. Everything the second round trip removed was freed." Otherwise it SHALL show "<n> removed components are still in memory" and one row per name, "<name>" for one instance and "<name> (<count> instances)" for more, with its reasons, then "Log to console" (see "Weak console log") and "Open in Sources" at the row's end, in that order.

#### Scenario: Leaky fixture [e2e]
- **WHEN** on the v2 fixture with `?leak` the user presses Start, toggles the leaky panel twice, Next, toggles it twice and Check in real DevTools
- **THEN** a row for `leaky-panel` lists `Still listening on window for "resize" (added in attached())`

#### Scenario: No leak [e2e]
- **WHEN** the same steps run without `?leak` toggling `toggled-panel`
- **THEN** the guide says "No leaks found. Everything the second round trip removed was freed."

#### Scenario: Action order [unit]
- **WHEN** a leak row is shown
- **THEN** its "Log to console" button comes before its "Open in Sources" button in DOM order

### Requirement: Aurelia 1 weak tracking
While a check is armed on Aurelia 1 the hook SHALL record each custom element controller's `unbind` with `WeakRef`s to the controller and its host, the name and the time, SHALL keep no strong reference, and SHALL restore `Controller.prototype.unbind` when the check ends.

#### Scenario: Leaky panel [unit]
- **WHEN** an unbound v1 component with a window `resize` listener added in `attached` is still alive after garbage collection
- **THEN** the report lists it with "Still listening on window for "resize" (added in attached())"

#### Scenario: Leaky panel in DevTools [e2e]
- **WHEN** the user runs the check on the v1 fixture with `?leak` and toggles the leaky panel off and on in steps 2 and 3
- **THEN** the results list `leaky-panel` with the `resize` listener and the `leaky:ping` subscription reasons

### Requirement: Leak line without removal time
After a full garbage collection each leak line SHALL read "<component>" (one instance) or "<component> (<n> instances)", without the time since removal, followed by its reasons. Without a full garbage collection the line keeps "· still in memory <n> s after removal", the only evidence it has.

#### Scenario: Leaky panel [unit]
- **WHEN** one `leaky-panel` leaked
- **THEN** its line starts with "leaky-panel", contains no "ago" and no "×"
