## ADDED Requirements

### Requirement: Hook calls wait for a pending install
A panel, Elements pane or Sources pane call to the hook, made while hook.js is still installing in the page, SHALL wait for the install (at most 3 s) and then run, instead of answering "DevTools hook not available". On a page without the hook global, the call SHALL answer at once, as before.

#### Scenario: Record while installing [unit]
- **GIVEN** the page has the prehook global but not yet `configureTimeline`
- **WHEN** the panel calls `configureTimeline` and the method appears 300 ms later
- **THEN** the call runs and returns its result

#### Scenario: No global [unit]
- **WHEN** the page has no hook global
- **THEN** the call answers "DevTools hook not available" without waiting
