## ADDED Requirements

### Requirement: Warnings name their component
A new `warnings` row SHALL carry the `componentId` and `componentName` of the custom element whose lifecycle (Aurelia 2 `activate` or `deactivate`, Aurelia 1 `bind`, `attached`, `detached` or `unbind`) runs synchronously when the warning is printed; when none does, those of the owner of the running event handler (wrapped while the `events` or the `warnings` layer records); otherwise neither. Aurelia 1 and Aurelia 2.

#### Scenario: Warning inside a lifecycle hook [unit]
- **WHEN** the warnings layer records and `console.warn('[DEV:aurelia] x')` is called inside the `attaching` hook of `user-card`
- **THEN** the `warnings` row has `componentName: 'user-card'` and the `componentId` of that instance

#### Scenario: Warning after an awaited hook [unit]
- **WHEN** the warning is printed after an `await` inside the `attaching` hook of `user-card`, outside any recorded handler
- **THEN** the `warnings` row has no `componentId` and no `componentName`

#### Scenario: Warning from a click handler [unit]
- **WHEN** a recorded click handler of `app` prints the warning
- **THEN** the `warnings` row has `componentName: 'app'`

#### Scenario: Warning from a click handler without the events layer [unit]
- **WHEN** only the `warnings` layer records and a click handler of `app` prints the warning
- **THEN** the `warnings` row has `componentName: 'app'` and there is no `events` row

#### Scenario: Warn twice in Chrome [e2e]
- **WHEN** the Timeline records and the user presses "Warn twice", on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the Warning row shows `app` in the Component column and its Event detail has the Component section with the `app` link

### Requirement: Warning component on repeats and rules
A repeated warning text SHALL keep the component of its first row. A component exclude rule SHALL apply to Warning rows like to other component rows.

#### Scenario: Repeat from another component [unit]
- **WHEN** `app` prints a warning and `user-card` prints the same text later
- **THEN** there is one `warnings` row with `count: 2` and `componentName: 'app'`

#### Scenario: Excluded component [unit]
- **WHEN** the exclude rules hold `{ on: 'component', name: 'user-card' }` and `user-card` prints a warning while recording
- **THEN** no `warnings` row is stored
