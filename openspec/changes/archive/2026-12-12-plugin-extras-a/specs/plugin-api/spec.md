## ADDED Requirements

### Requirement: Close a dialog from the Dialogs panel
On both versions, while at least one dialog is open, the Dialogs panel SHALL offer the action "Close dialog" with one choice per open dialog, `<order>. <Component>`, the topmost dialog picked first. Running it SHALL call that dialog controller's `cancel()`, so the app's own cancel paths run. With no dialog open the action SHALL NOT be offered. A dialog that closed meanwhile SHALL answer "That dialog is already closed".

#### Scenario: Close the open dialog [e2e]
- **WHEN** the user opens the fixture dialog and runs "Close dialog" in the Plugins tab, on the v2 `?plugins` page and on the v1 fixture
- **THEN** the dialog is gone from the page and the panel shows "No open dialogs"

#### Scenario: Already closed [unit]
- **WHEN** the picked dialog is no longer in the service's controllers
- **THEN** the action answers "That dialog is already closed"

#### Scenario: No dialog open [unit]
- **WHEN** no dialog is open
- **THEN** the panel offers no "Close dialog" action

### Requirement: Watch missing translation keys
On both versions the i18n panel SHALL offer "Watch missing keys" and, while watching, "Stop watching". While watching, each `tr` call whose key is missing in the current locale and its fallback SHALL be recorded once with key, namespace and locale, at most 200, then "and N more", and the panel SHALL show them in a "Missing keys" table. Stop, a page reload and DevTools closing SHALL leave the service's `tr` exactly as before the watch.

#### Scenario: Missing key shown [e2e]
- **WHEN** the user starts the watch and the page translates a key its resources lack, on the v2 `?plugins` page and on the v1 fixture
- **THEN** the "Missing keys" table lists that key with its namespace and locale

#### Scenario: Overflow capped [unit]
- **WHEN** more than 200 missing keys are recorded
- **THEN** the panel shows "and N more" below the table, remembering at most 1000 more keys, and past that shows "and at least 1000 more"

#### Scenario: Present key ignored [unit]
- **WHEN** the page translates a key present in the current locale or only in the fallback
- **THEN** nothing is recorded

#### Scenario: Restored [unit]
- **WHEN** the user stops the watch, or DevTools closes while it runs
- **THEN** the service's `tr` is the original again

### Requirement: One missing keys watch per page
One missing keys watch SHALL run per page: the panel of another app on the page SHALL offer "Watch missing keys", and pressing it SHALL stop the first watch and leave the first app's `tr` exactly as before its watch.

#### Scenario: Watch moves to another app [unit]
- **WHEN** app A's watch runs and the user presses "Watch missing keys" in app B's panel
- **THEN** app A's `tr` is the original again, app B is watched, and only app B's panel shows "Stop watching" and the "Missing keys" table
