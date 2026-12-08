## ADDED Requirements

### Requirement: Aurelia 1 navigation trigger
On Aurelia 1 each navigation row SHALL carry `detail.trigger`: "back or forward" when a `popstate` or `hashchange` was seen from the task before that navigation's `router:navigation:processing` until its `success`, `canceled` or `error`, else "link or code". The navigation event the Router History reads SHALL carry the same trigger.

#### Scenario: Back [unit]
- **WHEN** a `popstate` reaches the hook in the task before `processing` of a v1 navigation to `users/1`, or after `processing` and before `success`
- **THEN** the "Navigated to /users/1" row has `detail.trigger: 'back or forward'`

#### Scenario: Link [unit]
- **WHEN** a v1 navigation runs with no `popstate` or `hashchange` in its window, and a `popstate` happened two tasks before `processing`
- **THEN** its rows have `detail.trigger: 'link or code'`

#### Scenario: Fixture [e2e]
- **WHEN** the Timeline records on the Aurelia 1 fixture and the user clicks a route link, then presses Back
- **THEN** the two "Navigated to" rows show Trigger "link or code" and "back or forward"

### Requirement: Aurelia 1 Timeline module
The Aurelia 1 parts of the Timeline (v1 listener owners, v1 event and lifecycle wraps, v1 navigation rows and the v1 trigger) SHALL live in `src/hook/v1-timeline.ts`; `src/hook/timeline.ts` SHALL keep only the version switch and the call into it.

#### Scenario: Behaviour unchanged [unit]
- **WHEN** the Timeline and Aurelia 1 Timeline spec files run before and after the move
- **THEN** they pass with the same test counts and no test changed
