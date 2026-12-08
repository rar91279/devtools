## MODIFIED Requirements

### Requirement: Track entry format
Each entry SHALL be a `performance.measure` with numeric `start` and `end` and `detail.devtools` holding `dataType: 'track-entry'`, `trackGroup: 'Aurelia'`, `track` (one of Events, Components, Router, Store, Messages, Requests), a DevTools palette `color`, `tooltipText`, and `properties` as name/value string pairs. Labels SHALL lead with the subject, not the verb.

#### Scenario: Counter click entry
- **WHEN** the setting is on and the user clicks the fixture counter "+"
- **THEN** the observer sees a measure named `click → increment()` with `detail.devtools.track === 'Events'`, `trackGroup === 'Aurelia'`, `dataType === 'track-entry'` and `end >= start` ([e2e])

## ADDED Requirements

### Requirement: Profiler spans on the track
While the setting is on and the Profiler records, each hook span SHALL also produce a Components entry `<component> <hook>`, each router-hook span a Router entry, and each request span a Requests entry `<METHOD> <path>` with properties method, status, started by and read time, never bodies; while the Profiler does not record, these entries SHALL NOT be produced and no wrapper SHALL be installed for them.

#### Scenario: Mirrored spans [unit]
- **WHEN** the setting is on and the Profiler closes a hook, a router-hook and a request span
- **THEN** one measure each is written on Components, Router and Requests with those properties

#### Scenario: Setting off [unit]
- **WHEN** the setting is off and the Profiler closes the same spans
- **THEN** no measure is written

#### Scenario: User detail in Chrome [e2e]
- **WHEN** the setting is on and the Profiler records navigation to `/users/1` on the v2 fixture (`/api/users/1` route on Aurelia 1)
- **THEN** the observer sees `user-detail` `binding`/`attaching` on Components, `loading` (v1 `activate`) on Router, and the user request on Requests
