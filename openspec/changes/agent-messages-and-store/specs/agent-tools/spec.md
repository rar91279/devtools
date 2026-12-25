## ADDED Requirements

### Requirement: Messages area
`aurelia_read` SHALL read `messages`: the last recorded messages of the app on Aurelia 1 and 2, newest last, each with its name, a preview, the receivers, where it was sent and its cause as far as known, without the framework's own messages. With an id it SHALL give only the messages of that channel or type, with payloads. It SHALL say when messages are not recorded. `aurelia_timeline` `start` SHALL record them too.

#### Scenario: Sent and received [e2e]
- **WHEN** an agent executes `aurelia_timeline` `start`, clicks increment and reads `messages`, on both fixtures
- **THEN** `counter:changed` is listed with its receivers and the place that sent it

#### Scenario: Nobody listens [unit]
- **WHEN** a message without a subscriber was published
- **THEN** its `receivers` is empty

#### Scenario: Hidden payload [unit]
- **WHEN** a payload holds `token: 'x'`
- **THEN** the `token` value is `[hidden]`

### Requirement: Store changes
The area `store` SHALL give the current state once and the last 50 actions without their states, each with its index, number of changes and cause. With an id `<store>#<index>` it SHALL give that action with its changed paths, each with the value before and after, and where it was dispatched. Values under hidden keys SHALL be `[hidden]`.

#### Scenario: What changed [e2e]
- **WHEN** an agent reads `store` on both fixtures after one dispatch, and then the action by its index
- **THEN** the second answer names each changed path with old and new value

#### Scenario: State dropped [unit]
- **WHEN** the state of an old action is no longer kept
- **THEN** the answer says so and still names the action, its cause and origin

#### Scenario: Large state [unit]
- **WHEN** the state is longer than 20,000 characters
- **THEN** it is cut, with `truncated` and its first keys

## MODIFIED Requirements

### Requirement: Read tool
`aurelia_read` SHALL take an `area` and an optional `id`, and SHALL answer from the existing hook calls: `errors` (of one component with an id), `warnings` (recorded warning rows), `router`, `store` (the named store with an id, else the store named `default`, or the first), `messages`, `services` (containers, or one container's registrations with an id), `resources`, `apps`, or `activations` (one component's pending activation; id required; Aurelia 2 only).

#### Scenario: Errors [unit]
- **WHEN** one error is recorded for `aui-3` and an agent reads `errors` with id `aui-3`
- **THEN** the result lists that entry with its message and component name

#### Scenario: Read tool in Chrome [e2e]
- **WHEN** an agent reads `router`, `services` and `apps` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** each result is an object without `error`, and `apps` names the fixture's root
