## ADDED Requirements

### Requirement: Timeline timers come from the hook's deps
The Timeline recorder SHALL schedule its delayed work (the end of an Aurelia 1 navigation one task after `router:navigation:complete`, and the flush of held history rows) only through the `setTimeout` it receives in its deps, which the installed hook feeds from its own timers. It SHALL NOT call the page's global `setTimeout`.

#### Scenario: Navigation end waits for the injected timer [unit]
- **GIVEN** an Aurelia 1 timeline recording the `navigation` layer with a fake `setTimeout` in its deps
- **WHEN** the router publishes `router:navigation:complete` and the page fires `popstate` in the same task
- **THEN** no history row is added, and after the fake timer runs, a later `history.pushState` adds one history row

#### Scenario: No global timer [unit]
- **GIVEN** the global `setTimeout` is replaced by a spy
- **WHEN** the timeline records a v1 navigation and a history change
- **THEN** the spy is never called and the deps' `setTimeout` is called instead
