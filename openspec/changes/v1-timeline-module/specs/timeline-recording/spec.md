## ADDED Requirements

### Requirement: Aurelia 1 navigation trigger
On Aurelia 1 each navigation event SHALL carry the trigger aurelia-router reports at `router:navigation:processing` (`popstate` for Back or Forward, `api` otherwise, none for the first navigation or a refresh), and its outcome event SHALL carry the same trigger. Timeline rows, the Router track and Router History SHALL read it as on Aurelia 2.

#### Scenario: Back [unit]
- **WHEN** a v1 navigation to `home` is processed while the router has `isNavigatingBack` set, and the flag is cleared before `success`
- **THEN** the "Navigating to /home" and "Navigated to /home" rows have `detail.trigger: 'popstate'`

#### Scenario: Link [unit]
- **WHEN** a v1 navigation is processed with none of the router's direction flags set
- **THEN** its rows and events have trigger `api`

#### Scenario: First navigation [unit]
- **WHEN** a v1 navigation is processed with `isNavigatingFirst` set
- **THEN** its events have trigger `null`

#### Scenario: Fixture [e2e]
- **WHEN** the Timeline records on the Aurelia 1 fixture and the user clicks About, then User 1, then presses Back
- **THEN** the three "Navigated to" rows show Trigger "link or code", "link or code" and "back or forward", and Router History's start rows end in `api`, `api` and `popstate`

### Requirement: Aurelia 1 Timeline module
The Aurelia 1 parts of the Timeline (v1 listener owners, v1 event and lifecycle wraps, the history tap and the v1 navigation rows) SHALL live in `src/hook/v1-timeline.ts`; `src/hook/timeline.ts` SHALL keep only the version switch and the calls into it.

#### Scenario: Behaviour unchanged [unit]
- **WHEN** the Timeline and Aurelia 1 Timeline spec files run before and after the move
- **THEN** they pass with the same test counts and no test changed
