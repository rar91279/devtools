## MODIFIED Requirements

### Requirement: Dispatched by framework code
When the stack of an action has no app frame and no event is known, all its frames SHALL fold behind one button that reads "a template binding or other framework code"; expanding it SHALL list the frames. Other tabs keep "N framework frames". With an event known and no app frame, Store and Messaging SHALL show only the line of the event, without frames.

#### Scenario: Dispatch from a template [unit]
- **WHEN** a stack has two framework frames and no app frame
- **THEN** the button has that text, and expanding the button lists the two frames

#### Scenario: Event known [unit]
- **WHEN** a template dispatches `addItem` and no frame is the app's
- **THEN** the section holds only "click → dispatch addItem in store-panel"

### Requirement: The click behind an action without a recording
While the Timeline does not record, an action SHALL carry the event that ran when it was dispatched, and "Dispatched from" SHALL name it in the words of "Action causes". The component SHALL be a link and a method SHALL have Sources and Editor, except after a reload. With an event the sentence about framework code and the one that asks to record SHALL NOT show; without an app frame no frames SHALL show. Messaging SHALL do the same under "Published from". Aurelia 1 and Aurelia 2.

#### Scenario: Dispatch in a template [unit]
- **WHEN** nothing records and a click in `basket` dispatches `removeLine` from its template
- **THEN** the section reads "click → dispatch removeLine in basket" and neither other sentence shows

#### Scenario: No event [unit]
- **WHEN** an action is dispatched from a timer
- **THEN** the section reads as before

#### Scenario: After a reload [unit]
- **WHEN** the action was kept from the page before a reload
- **THEN** the line names the component as text, without links and buttons

#### Scenario: In Chrome [e2e]
- **WHEN** nothing records and the user clicks a button that dispatches or publishes, on both fixtures
- **THEN** Store and Messaging name the click and the component

### Requirement: Action payload under Changes
The state pane SHALL show, in this order, Changes, Payload (open by default), Dispatched from and the state. The Payload SHALL leave out the `type` (or, without one, the `name`) whose value is the row label, an undefined `type` and `pipedActions` with one action, and SHALL be hidden when nothing else is left. Aurelia 1 and Aurelia 2.

#### Scenario: Order [unit]
- **WHEN** a row with a payload and a previous state is selected
- **THEN** the sections are Changes, Payload (expanded), Dispatched from and the state tree, in this order

#### Scenario: Payload with only its type [unit]
- **WHEN** a row whose action is `{ type: 'increment' }` is selected
- **THEN** no Payload section is shown

#### Scenario: Label key left out [unit]
- **WHEN** a row whose action is `{ name: 'add', params: [1] }` is selected
- **THEN** the Payload lists only `params`

#### Scenario: Aurelia 1 dispatch [unit]
- **WHEN** aurelia-store sends `{ name: "add", params: [1], pipedActions: [one], type: undefined }`
- **THEN** the Payload lists only `params`
