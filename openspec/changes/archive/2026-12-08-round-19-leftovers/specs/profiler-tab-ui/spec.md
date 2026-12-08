## ADDED Requirements

### Requirement: Profile request fields are checked
Loading SHALL refuse with "This file is not an Aurelia DevTools profile." a file with a request whose `status` is present and not a finite number, or whose `timing` is present and neither `"hidden"` nor an object with finite numeric `connect`, `waitingForServer` and `download`. It SHALL keep the shown profile.

#### Scenario: Broken request fields [unit]
- **WHEN** a saved file's request span has `status: "200"`, or `timing: { connect: "x", waitingForServer: 1, download: 1 }`
- **THEN** `parseProfileFile` returns `{ error: 'This file is not an Aurelia DevTools profile.' }`

#### Scenario: Valid request fields [unit]
- **WHEN** a saved file's request span has `timing: 'hidden'`, numeric timing, or no `status` and no `timing`
- **THEN** the file loads
