## ADDED Requirements

### Requirement: Removed components are not read during the check
While a leak check is in its second trip, the hook SHALL answer every controller lookup by id for a component the check counts as removed with "no component" without reading that component's weak reference, on Aurelia 1 and Aurelia 2. Live components SHALL resolve as before, and after the check finishes or is cancelled a removed component that is still alive SHALL resolve again.

#### Scenario: Removed id in the second trip [unit]
- **GIVEN** a leak check whose first trip removed `user-detail`
- **WHEN** the second trip runs and `getControllerByInstanceId` is called with that component's id
- **THEN** it returns `null` and the id's weak reference is not dereferenced

#### Scenario: Live id in the second trip [unit]
- **WHEN** the same lookup is made for a component on the page
- **THEN** its controller is returned

#### Scenario: After the check [unit]
- **WHEN** the check finishes or is cancelled and the removed component is still alive
- **THEN** the lookup returns its controller again

#### Scenario: inspectAurelia during the check [unit]
- **WHEN** `inspectAurelia` is called with a view-model during the second trip
- **THEN** no removed component's weak reference is dereferenced

#### Scenario: Inspected component during Start again [e2e]
- **GIVEN** the user selected a route component in the panel and expanded one of its values
- **WHEN** the user starts a leak check, navigates away and back, and presses Start again on either fixture
- **THEN** the report lists no leaked component

### Requirement: Weak reference reads are listed
Every `.deref()` call in the page hook's source SHALL appear in a test allowlist by file and enclosing function, each with its reason; a new call SHALL fail the test until it is routed through the guarded controller lookup or added with its reason.

#### Scenario: Planted read [unit]
- **WHEN** a hook source gains a `.deref()` call in a function that is not on the list
- **THEN** the test fails and names the file and the function
