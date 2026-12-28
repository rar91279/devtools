## ADDED Requirements

### Requirement: Watch a value of a service
"Log changes to console" and "Pause when it changes" SHALL work on a State row of a created service, also a nested one, with the same words, keys and log lines as for a component, labelled `<service>.<path>:`. The watch SHALL stay when something else is selected and SHALL end when it is switched off, the owner of its container goes or DevTools closes. No watch SHALL create a service. Aurelia 1 and Aurelia 2.

#### Scenario: Change of a service [unit]
- **WHEN** Log changes is on for `user` of `SessionStore` and code sets it to null
- **THEN** the console gets one line that starts `SessionStore.user:`

#### Scenario: Owner gone [unit]
- **WHEN** the component that owns the container is removed
- **THEN** the observer has as many listeners as before the watch

#### Scenario: Service in Chrome [e2e]
- **WHEN** the user switches on Log changes for a State value on both fixtures and the page changes it
- **THEN** the console has the line, on Aurelia 2 with the place of the write

### Requirement: One value has one watch
A value SHALL have at most one listener of the hook, whichever row of a component or a service switched it on. Every row of that value SHALL show the same badge and be able to end the watch. The Console line SHALL name the row that switched it on, and the watch SHALL end with that component. When another row changes the watch, the answer of `setPropertyWatch` SHALL name the first one in `setBy`.

#### Scenario: Two ways to one value [unit]
- **WHEN** a component and Services both show `SessionStore.user`, the first switches on Log changes and the second switches it off
- **THEN** one line is logged per change before, and none after

### Requirement: Service watches are restored after a reload
After a reload on the same origin a watch of a service SHALL be set again when the same service exists within 5 seconds and its value is observed; otherwise it SHALL be dropped without a message. Aurelia 1 and Aurelia 2.

#### Scenario: Service created in time [unit]
- **WHEN** `SessionStore.user` logged changes and the service exists 2 seconds after the reload
- **THEN** its watch is set once

#### Scenario: Service created late [unit]
- **WHEN** the service is created 10 seconds after the reload
- **THEN** no watch is set and the service was not created for it

## MODIFIED Requirements

### Requirement: Unavailable watch
A row with `watchable: false` SHALL not offer "Log changes to console" or "Pause when it changes" in its menu, and W and B on it SHALL do nothing. The `title` of its name SHALL be the `watchReason`, unless the name already says how Aurelia observes the property.

#### Scenario: Unobserved property
- **WHEN** the inspector shows `note` with `watchable: false`
- **THEN** its menu has no watch items, and pressing W on the row calls no host method

#### Scenario: Value of a service [unit]
- **WHEN** State shows `note` that nothing observes
- **THEN** its name has the title "note is not observed yet. Watch works once a binding reads it or it is @observable."

### Requirement: Inspector edits never pause
A change that an edit in the panel causes (a property, a nested value or a value of a service) SHALL be logged like any watched change but SHALL NOT run `debugger`, so the DevTools `inspectedWindow.eval` call that made the edit returns.

#### Scenario: Edit with Break on
- **WHEN** Break is on for `value` and the user edits `value` to 5 in the inspector
- **THEN** one `[Aurelia DevTools] counter.value:` line with old value and `5` is logged, no `Debugger.paused` event occurs, and the inspector shows 5

#### Scenario: Nested and service value [unit]
- **WHEN** Break is on for `selectedUser.name` or for `SessionStore.user` and the user edits it in the panel
- **THEN** one line is logged and the page does not pause

### Requirement: Row menu eligibility and closing
The watch items apply when `<property-list>`'s `watchable` bindable (default `false`) is set, the path of the row holds only names, its `watchable` is `true` and its component or service exists. Bindables, Properties and custom-attribute bindables of the inspector and State in Services SHALL set it. The menu closes on Escape (focus returns to "More actions"), on Tab, when focus leaves it, and after an item runs; arrow keys, Home and End move between items (see "Row actions menu by keyboard").

#### Scenario: Escape closes the menu
- **WHEN** the row menu of `value` is open and the user presses Escape
- **THEN** the menu closes and focus returns to the `value` row
