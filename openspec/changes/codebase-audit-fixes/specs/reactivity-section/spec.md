## MODIFIED Requirements

### Requirement: Data flow refresh
While expanded and not stale, the section SHALL reload after a property change of the selected component, at most once per 150 ms: the first change schedules the reload 150 ms later and changes until then do not move it, so a continuous stream of changes still reloads every 150 ms.

#### Scenario: Debounced [unit]
- **WHEN** three property changes arrive within 100 ms
- **THEN** `getDataFlow` is called once, 150 ms after the first

#### Scenario: Continuous changes [unit]
- **WHEN** a property change arrives every 100 ms for 1 s
- **THEN** `getDataFlow` is called at least 5 times during that second
