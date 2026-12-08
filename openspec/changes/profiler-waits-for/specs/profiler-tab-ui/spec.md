## ADDED Requirements

### Requirement: What a hook waits for
The Profiler SHALL list, in a hook or router-hook detail, each request the hook started that was still open while the hook waited, as "waits for <request> (<overlap>)", longest first, at most three plus "and n more"; the component's activation detail SHALL repeat the longest among the component's hooks, wherever the hook sits in the waterfall; the Ranked row's description SHALL add "waits for n requests"; requests only "probably started" by the hook SHALL NOT be listed.

#### Scenario: Request spans the waiting tail [unit]
- **WHEN** a hook with waiting 1900 ms started a request open for that whole tail
- **THEN** the hook detail reads "waits for GET /users/1.json (1900 ms)"

#### Scenario: Request ended before the hook returned [unit]
- **WHEN** the request the hook started ended before the waiting tail began
- **THEN** no "waits for" line is shown

#### Scenario: Probably started [unit]
- **WHEN** a request's `by.how` is `probably`
- **THEN** it is not listed

#### Scenario: More than three [unit]
- **WHEN** a hook waited on four requests it started
- **THEN** three are listed and "and 1 more"

#### Scenario: Router hook under the navigation [unit]
- **WHEN** a `loading()` router hook that sits under the navigation waited on a request it started
- **THEN** the component's activation detail reads "loading() waits for GET /users/1.json"

#### Scenario: Ranked [unit]
- **WHEN** a component's hook waited on one request it started
- **THEN** its Ranked row's `aria-label` and description end with "waits for 1 request"

#### Scenario: Routed component in real DevTools [e2e]
- **WHEN** the user records navigating to `/users/1` on either fixture and selects the `user-detail` routing hook (`loading()` on Aurelia 2, `activate()` on Aurelia 1)
- **THEN** its detail says "waits for GET" with the fixture's user request, and the `user-detail` activation repeats it
