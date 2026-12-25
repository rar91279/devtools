## ADDED Requirements

### Requirement: Messages area
`aurelia_read` SHALL read `messages`: the last recorded messages of the app on Aurelia 1 and 2, newest last, each with its name, a preview, the receivers, where it was sent and its cause as far as known, without the framework's own messages. With an id it SHALL give only the messages of that channel or type, with payloads. It SHALL say when messages are not recorded.

#### Scenario: Sent and received [e2e]
- **WHEN** an agent executes `aurelia_timeline` `start`, clicks increment and reads `messages`, on both fixtures
- **THEN** `counter:changed` is listed with its receivers and the place that sent it

#### Scenario: Nobody listens [unit]
- **WHEN** a message without a subscriber was published
- **THEN** its `receivers` is empty

#### Scenario: Hidden payload [unit]
- **WHEN** a payload holds `token: 'x'`
- **THEN** the `token` value is `[hidden]`

#### Scenario: Hidden name [unit]
- **WHEN** a plain value or a list is published on `session:tokens`
- **THEN** its preview and payload are `[hidden]`

### Requirement: Messages in an agent's recording
`aurelia_timeline` `start` SHALL record messages too, also while the panel records the Timeline; the end of the agent's recording SHALL end that part and leave the Messaging log of the panel as it was.

#### Scenario: Paused Messaging log [unit]
- **WHEN** the Messaging log is paused and an agent's recording takes a message
- **THEN** the agent reads it, and the panel's read says recording is off and lists nothing

#### Scenario: Long recording [unit]
- **WHEN** the user pauses the Messaging log and an agent's recording takes more messages than the log keeps
- **THEN** the panel still lists the user's messages, with their payloads

### Requirement: Store changes
The area `store` SHALL give the current state once and the last 50 actions without their states, each with its index, number of changes and cause. With an id `<store>#<index>` it SHALL give that action with its changed paths, each with the value before and after, and where it was dispatched. Values under hidden keys SHALL be `[hidden]`. A value or an action that is cut SHALL end with "…".

#### Scenario: What changed [e2e]
- **WHEN** an agent reads `store` on both fixtures after one dispatch, and then the action by its index
- **THEN** the second answer names each changed path with old and new value

#### Scenario: State dropped [unit]
- **WHEN** the state of an old action is no longer kept
- **THEN** the answer says so and still names the action, its cause and origin

#### Scenario: Large state [unit]
- **WHEN** the state is longer than 20,000 characters
- **THEN** it is cut, with `truncated` and its first keys

### Requirement: Store log for an agent
`aurelia_timeline` `start` SHALL begin the store log when it is not yet read or DevTools was closed, not when the user paused it, and the answer of `store` SHALL say when actions are not recorded.

#### Scenario: DevTools closed and reopened [unit]
- **WHEN** DevTools closed, which turned the store log off, and an agent executes `start`
- **THEN** actions are recorded again; after a Pause by the user they are not

## MODIFIED Requirements

### Requirement: Read tool
`aurelia_read` SHALL take an `area` and an optional `id`, and SHALL answer from the existing hook calls: `errors` (of one component with an id), `warnings` (recorded warning rows), `router`, `store` (the named store with an id, else the store named `default`, or the first), `messages`, `services` (containers, or one container's registrations with an id), `resources`, `apps`, or `activations` (one component's pending activation; id required; Aurelia 2 only).

#### Scenario: Errors [unit]
- **WHEN** one error is recorded for `aui-3` and an agent reads `errors` with id `aui-3`
- **THEN** the result lists that entry with its message and component name

#### Scenario: Read tool in Chrome [e2e]
- **WHEN** an agent reads `router`, `services` and `apps` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** each result is an object without `error`, and `apps` names the fixture's root

### Requirement: Timeline recording tool
`aurelia_timeline` SHALL take `action` `start`, `stop`, `status` or `rows`, on Aurelia 1 and 2. `start` SHALL start a Timeline recording with the layers the hook holds, or answer "Already recording"; `stop` SHALL stop only a recording an agent began, else end only the messages an agent added and say so, else return an `error`, and a panel stop SHALL end the agent's claim; `status` SHALL answer `recording` and `layers`. The panel SHALL show a recording an agent started.

#### Scenario: Agent Timeline start and stop [unit]
- **WHEN** the Timeline is idle and an agent executes `start`, then `stop`
- **THEN** the hook records between the two and is idle after `stop`

#### Scenario: Panel Timeline left alone [unit]
- **WHEN** the panel started a Timeline recording and an agent executes `start` and then `stop` twice
- **THEN** `start` answers that it already records and adds the messages, the first `stop` ends those, the second returns an `error`, and the recording still runs

#### Scenario: Timeline from an agent in Chrome [e2e]
- **WHEN** an agent executes `aurelia_timeline` `start`, clicks increment, asks for `rows` and executes `stop` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the rows hold the click with a `componentId`, and the panel's Timeline shows no recording after the stop
