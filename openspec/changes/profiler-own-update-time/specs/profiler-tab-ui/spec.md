## ADDED Requirements

### Requirement: Updates inside a component's own hooks counted once
Ranked and the span details SHALL count update time that ran inside a component's own activation once, in its Updates and not in its own time; a span with such time SHALL show "updates inside <ms> ms" in its detail. Profiles saved without `ownUpdates` SHALL rank as before.

#### Scenario: Counted once [unit]
- **WHEN** a component's activation span lasts 12 ms with `ownUpdates` 5 and its Updates hold 5 ms
- **THEN** Ranked shows own time 7 ms and the row's total is 12 ms

#### Scenario: Old profile [unit]
- **WHEN** a profile saved before this change is loaded
- **THEN** every component ranks with the same own time as before

#### Scenario: Hook update in Chrome [e2e]
- **WHEN** on each fixture with `?profile` the Profiler records the activation whose hook sets a bound property
- **THEN** Ranked's own time plus Updates for that component equals its span time within 1 ms, and the span detail shows "updates inside"
