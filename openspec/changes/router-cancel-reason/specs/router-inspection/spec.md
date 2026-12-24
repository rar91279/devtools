## MODIFIED Requirements

### Requirement: Navigation event stream
When the status is `ok`, the hook SHALL subscribe to the router's `au:router:navigation-start`, `-end`, `-cancel` and `-error` channels. For each event it SHALL push a `navigation` hook event with the `channel`, navigation `id`, `instructions` as a path string and `trigger` (start events only); the arrival time is the hook event's own `t`. Error events SHALL also carry `error` as a message string, and on Aurelia 2 cancel events the router's own `reason` as a string when it gives one.

#### Scenario: Successful navigation
- **WHEN** the page navigates from `/` to `/users/2`
- **THEN** a `navigation` event with channel `au:router:navigation-start` and then one with `au:router:navigation-end` are pushed, both with the same `id` and `instructions` containing `users/2`

#### Scenario: Failing navigation
- **WHEN** the page navigates to `/users/fail`, whose component throws while loading
- **THEN** a `navigation` event with channel `au:router:navigation-error` and a non-empty `error` string is pushed

#### Scenario: Unknown path
- **WHEN** the page navigates to an unknown path `/nope` (`@aurelia/router` rc.2 cancels unknown paths instead of failing them)
- **THEN** a `navigation` event with channel `au:router:navigation-cancel` and `instructions` `nope` is pushed

#### Scenario: Cancelled navigation
- **WHEN** a guard rejects a navigation (unit test with a fake event aggregator publishing `au:router:navigation-cancel`)
- **THEN** a `navigation` event with channel `au:router:navigation-cancel` and `reason` "guardsResult is false" is pushed

#### Scenario: Tap installed without a pre-hook
- **WHEN** there is no pre-hook and the app is found only by the `$aurelia` scan of `getAppRecords()` (unit test with a fake container and event aggregator)
- **THEN** the router tap is installed and router events are pushed as `navigation` events

#### Scenario: Subscribed once
- **WHEN** the hook install runs twice on the same page
- **THEN** each router event is pushed exactly once
