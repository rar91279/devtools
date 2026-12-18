## MODIFIED Requirements

### Requirement: Reload and record injection
The debug host's `reloadAndRecord(config)` SHALL call `inspectedWindow.reload({ injectedScript })` with, in the top frame only, the flag, the pre-hook source and the hook source, and SHALL not reload when either source cannot be read. The pre-hook copy SHALL return at once when the pre-hook content script already ran.

#### Scenario: Reload and record (CDP e2e)
- **WHEN** Reload and record is used on the v2 fixture at `/users/2`
- **THEN** without pressing Record the Timeline shows the first navigation as one "Navigated to /users/2" row, no `page load` row, and the Store's first row is not `@attached`; on the v1 fixture it shows the `page load /` row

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
- **THEN** the three "Navigated to" rows show Trigger "link or code", "link or code" and "back or forward", and Router History's rows end in "by link or code", "by link or code" and "by back or forward"
