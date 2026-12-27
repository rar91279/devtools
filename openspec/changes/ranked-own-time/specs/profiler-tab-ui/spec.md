## ADDED Requirements

### Requirement: Ranked counts each component once
Ranked SHALL leave the time of component rows that ran inside an update out of the time of that update, nested rows only once. The own times of all components SHALL NOT add up to more than the activity. When several updates were joined in one row and time was left out, the title of its Total SHALL say "Approximate: several updates were joined.". Agents SHALL get the same numbers. Aurelia 1 and Aurelia 2.

#### Scenario: Parent around slow children [unit]
- **WHEN** an update of `app` lasts 157 ms and 30 `price-tag` rows inside it take 149 ms
- **THEN** `price-tag` is first with 149 ms and `app` has 8 ms

#### Scenario: Nested children [unit]
- **WHEN** a child row of 100 ms holds a grandchild row of 60 ms inside an update of 120 ms
- **THEN** 20 ms stay with the update

#### Scenario: Joined updates [unit]
- **WHEN** a component wrote three times in one activity around child rows
- **THEN** its Total has the title about joined updates and is not negative

#### Scenario: Slow child in Chrome [e2e]
- **WHEN** a parent update with a slow child is recorded on the v2 and the v1 fixture
- **THEN** the child is the first row of Ranked

## MODIFIED Requirements

### Requirement: Key numbers of a ranked component
The detail of a Ranked row SHALL show "Own time", "Updates", "Average update", "Waiting" and "Requests" as far as they are not zero, and the share of its total in the component time of the activity or recording. The share SHALL be left out when the component waited longer than it worked.

#### Scenario: Share [unit]
- **WHEN** `user-card` has 3 of 25 ms component time in the recording
- **THEN** its detail reads "12 % of all component time in this recording"

#### Scenario: Cut profile [unit]
- **WHEN** the recording stopped at 20,000 spans
- **THEN** the share is followed by "The recording was cut at its limit."

#### Scenario: Mostly waiting [unit]
- **WHEN** `slow-panel` waited 1,601 ms and worked 12 ms
- **THEN** its detail shows Waiting and no share

### Requirement: Updates inside a component's own hooks counted once
Ranked and the span details SHALL count update time that ran inside a component's own activation or hooks once, in its Updates and not in its own time (an activation's own time also leaves out the `ownUpdates` of the hooks it keeps); an activation or hook row with such time SHALL show "updates inside <ms> ms" in its detail. Profiles saved without `ownUpdates` SHALL count these updates by the place of their row in time.

#### Scenario: Counted once [unit]
- **WHEN** a component's activation span lasts 12 ms with `ownUpdates` 5 and its Updates hold 5 ms
- **THEN** Ranked shows own time 7 ms and the row's total is 12 ms

#### Scenario: Old profile [unit]
- **WHEN** a saved activation of 12 ms without `ownUpdates` holds an update row of 5 ms of the same component
- **THEN** Ranked shows own time 7 ms and total 12 ms

#### Scenario: Hook update in Chrome [e2e]
- **WHEN** on each fixture with `?profile` the Profiler records the activation whose hook sets a bound property
- **THEN** the activation has `ownUpdates` above 0, Ranked's own time for that component plus its `ownUpdates` equals its activation time plus its template rows before the activation within 1 ms, and the span detail shows "updates inside"
