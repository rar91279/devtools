## ADDED Requirements

### Requirement: Force a template-controller branch
For a selected template controller the inspector SHALL show one Force line: for `if` the buttons **Show** and **Hide** (Aurelia 1 and Aurelia 2); for `switch` a case picker listing the case values its template declares (Aurelia 2); for `promise` the buttons **Pending**, **Resolved** and **Rejected** (Aurelia 2). Forcing SHALL set the controller's bound value so the chosen branch renders. On Aurelia 1 the `switch` and `promise` lines SHALL NOT show.

#### Scenario: Switch cases [unit]
- **WHEN** a `switch` declares the cases `first` and `second` and the user picks `second`
- **THEN** the picker lists `first` and `second` and the `second` case view renders

#### Scenario: Aurelia 1 if [e2e]
- **WHEN** on the v1 fixture the user selects an `if` controller and presses Hide, then Show
- **THEN** the guarded content leaves the page DOM, then returns, and no Force line for `switch` or `promise` is shown

#### Scenario: Same line in the Elements pane [e2e]
- **WHEN** the user selects in Elements the comment Aurelia leaves in the template controller's place
- **THEN** the Elements pane shows the same Force line

### Requirement: Forced promise values and page errors
A forced Resolved SHALL resolve with `undefined`, an error the page's controller throws while forced SHALL be rethrown unchanged, and a forced Rejected SHALL reject with `Error("Forced by Aurelia DevTools")` without an unhandled rejection reaching the page.

#### Scenario: Promise forced Rejected [unit]
- **WHEN** the user forces a `promise` controller to Rejected
- **THEN** its `catch` view renders with the error "Forced by Aurelia DevTools" and the page's `unhandledrejection` listener is not called

### Requirement: Restore a forced branch
While a controller is forced, a **Restore** button at the right end of the Force line SHALL put it back to what its own binding gives now, by re-evaluating that binding, never from a stored copy.

#### Scenario: Source changed while forced [unit]
- **WHEN** an `if` bound to `show` is forced to Hide, the app sets `show` from `false` to `true`, and the user presses Restore
- **THEN** the guarded content renders

#### Scenario: Restore after a forced promise and switch [e2e]
- **WHEN** on the v2 `?branches` page the user forces the `promise` to Rejected and a `switch` case, then presses Restore on each
- **THEN** the page DOM shows the branch and case the app's own values give

### Requirement: Forced branches end with DevTools
Forced controllers SHALL be restored when DevTools closes. Nothing forced SHALL persist across a reload, and the record of forced controllers SHALL hold no strong reference, so a removed forced controller is freed and is not read during a leak check.

#### Scenario: DevTools closes [unit]
- **WHEN** two controllers are forced and the hook receives the DevTools-closed message
- **THEN** both are restored through their bindings

#### Scenario: Removed while forced [unit]
- **WHEN** a forced controller is removed and a leak check runs its second trip
- **THEN** the controller is not read and the check does not count the forced record as a holder
