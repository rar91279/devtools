## MODIFIED Requirements

### Requirement: Aurelia 1 tracks
On an Aurelia 1 page, each aurelia-router navigation SHALL produce one Router entry from `router:navigation:processing` to `success`, `canceled` or `error` of the same instruction, shaped as on Aurelia 2 without a trigger. History calls SHALL produce no Router entry and `router:navigation:*` channels no Messages entry. Messages, Store and the help line SHALL otherwise be as on Aurelia 2.

#### Scenario: v1 help line [unit]
- **WHEN** the detected app is Aurelia 1 and the Settings page is open
- **THEN** the help line does not contain "Aurelia 1:" and the checkbox is enabled

#### Scenario: v1 navigation span [unit]
- **WHEN** the track is on and a fake v1 event aggregator publishes `router:navigation:processing` then `router:navigation:success` with one instruction for `users/1`
- **THEN** exactly one Router measure `/users/1` with color `secondary`, `end > start`, properties instructions and result `end` and no trigger is emitted, and no Messages measure

#### Scenario: v1 cancelled navigation [unit]
- **WHEN** the second publish is `router:navigation:canceled`
- **THEN** the measure is `/users/1 ✕` with color `error` and result `cancel`

#### Scenario: No history marks [unit]
- **WHEN** the track is on and `history.pushState` is called on a v1 page
- **THEN** no Router measure is emitted

#### Scenario: v1 fixture [e2e]
- **WHEN** the setting is on and the user navigates the v1 fixture to `/users/1` and presses `counter`'s "+"
- **THEN** the measures include "user-detail activate" on Components, "click → increment()" on Events, a Router measure `/users/1` with a duration, and no Messages measure whose name starts with `router:navigation:`
