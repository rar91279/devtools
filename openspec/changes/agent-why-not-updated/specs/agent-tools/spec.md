## REMOVED Requirements

### Requirement: Timeline rows tool
**Reason**: at most ten tools; the rows belong to the recording.
**Migration**: `aurelia_timeline` with `action` `rows`, and the same `limit` and `layer`.

## ADDED Requirements

### Requirement: Timeline rows action
`aurelia_timeline` with `action` `rows` SHALL return the last `limit` Timeline rows (default 100, at most 500), of one `layer` when given, each with its id, time, layer, title, `componentId`, component name, duration, payload, `detail` and cause, masked. It SHALL say when the Timeline is not recording and which layers are off in the panel.

#### Scenario: Not recording [unit]
- **WHEN** the Timeline is not recording and an agent asks for `rows`
- **THEN** the result has `recording: false` and a note to use `start`

#### Scenario: Row fields and layer [unit]
- **WHEN** the Timeline holds an `events` row of `aui-3` with a `detail` and a `warnings` row, and an agent asks for `rows` with `layer` `events`
- **THEN** only the `events` row is returned, with `componentId` `aui-3` and its `detail`

#### Scenario: Layer off in the panel [unit]
- **WHEN** the user records only `events` in the panel and an agent asks for `rows`
- **THEN** the note names the layers that are not recorded

#### Scenario: Hiding off [unit]
- **WHEN** the hook received an empty pattern and a row payload holds `token: "x"`
- **THEN** the row's payload holds `token: "x"`

### Requirement: Why a property does not update
The area `reactivity` SHALL give per property of the Reactivity section `reason` and `fix` in the words of the panel, without the property's name, when the view does not follow it, on Aurelia 1 and 2. A property without a reason SHALL have neither field; those with a reason SHALL come first. `others` SHALL name the properties no binding names that the panel marks in Properties, one entry per reason.

#### Scenario: Not observed [e2e]
- **WHEN** a method called from the template reads a property nothing observes, on both fixtures, and an agent reads `reactivity` of that component
- **THEN** `others` names the property with the reason and the fix the panel shows for that version

#### Scenario: One time [unit]
- **WHEN** a bindable is bound with `one-time`
- **THEN** its `reason` says that later changes in the parent do not arrive

### Requirement: Where a value comes from and leads to
Each property of the area `reactivity` SHALL have `comesFrom` and `leadsTo`, each at most 20 short texts in the words of the Reactivity section with the component id beside them, then "and <n> more".

#### Scenario: Through a getter [unit]
- **WHEN** `total` reads `items`, which `app` binds from `cart`, and an agent reads `reactivity`
- **THEN** `comesFrom` of `total` holds `reads items → app · cart (items.bind="cart")` with the id of `app`

### Requirement: What an agent's recording leaves behind
The end of the recording, by the agent, the panel or DevTools closing, SHALL end the watch and the tracking the agent started and nothing the user turned on. A property to watch that is hidden, not observed or excluded from the Timeline SHALL be refused with an `error`, and nothing SHALL start.

#### Scenario: Refused watch [unit]
- **WHEN** an agent executes `start` with `watch` on `password`, or on a property nothing observes
- **THEN** the result is an `error` that says why, and the Timeline does not record

### Requirement: Who wrote a value
`aurelia_timeline` `start` SHALL also record the causes of updates, without an outline on the page, and with `watch` the changes of one property, whatever layers the panel chose: old and new value, cause and, on Aurelia 2, the stack of the writer. Nothing SHALL be written to the Console.

#### Scenario: Writer [e2e]
- **WHEN** an agent starts with `watch` on `value` of `counter`, clicks increment and asks for `rows`, on both fixtures
- **THEN** a row holds the old and new value and the click as cause; on Aurelia 2 its stack names the handler

#### Scenario: Object on the path replaced [unit]
- **WHEN** an agent watches `order.status` of a component and the app sets a new `order`
- **THEN** a row holds the old and new `order`, and `rows` says that the property is no longer watched

#### Scenario: Setting off [unit]
- **WHEN** Track updates is off, an agent starts and a surface opens
- **THEN** the causes are still recorded, no outline and no count is shown, and after `stop` nothing is tracked

#### Scenario: Setting on [unit]
- **WHEN** the user has Track updates on and an agent starts and stops
- **THEN** Track updates stays on

### Requirement: Writer that is not known
On Aurelia 1, and on Aurelia 2 for a getter and a property that got its value from a binding to a getter, the change is reported later: the row SHALL have no stack, and `rows` SHALL say that the writer is not known and to watch what the getter reads.

#### Scenario: Writer of a getter [unit]
- **WHEN** an agent watches a getter, or a bindable bound to it, on Aurelia 2 and the app changes a field the getter reads
- **THEN** the row has the cause and no stack, and `rows` says that the writer is not known; a watch on the field itself has no such note

## MODIFIED Requirements

### Requirement: Recording tool actions
The Profiler and Timeline recording tools SHALL accept `start`, `stop` and `status`, the Timeline tool also `rows`; their descriptions SHALL name them, and any other action SHALL answer an `error` that names the allowed ones. An element argument that is not an element of the top page SHALL answer "element is in an iframe or not an element; use an element of the top page".

#### Scenario: Wrong action [unit]
- **WHEN** an agent calls the Timeline tool with action `end`
- **THEN** it answers the error and recording is unchanged

### Requirement: Timeline recording tool
`aurelia_timeline` SHALL take `action` `start`, `stop`, `status` or `rows`, on Aurelia 1 and 2. `start` SHALL start a Timeline recording with the layers the hook holds, or answer "Already recording"; `stop` SHALL stop only a recording an agent began, else return an `error`, and a panel stop SHALL end the agent's claim; `status` SHALL answer `recording` and `layers`. The panel SHALL show a recording an agent started.

#### Scenario: Agent Timeline start and stop [unit]
- **WHEN** the Timeline is idle and an agent executes `start`, then `stop`
- **THEN** the hook records between the two and is idle after `stop`

#### Scenario: Panel Timeline left alone [unit]
- **WHEN** the panel started a Timeline recording and an agent executes `start` and then `stop`
- **THEN** `start` answers "Already recording", `stop` returns an `error`, and the recording still runs

#### Scenario: Timeline from an agent in Chrome [e2e]
- **WHEN** an agent executes `aurelia_timeline` `start`, clicks increment, asks for `rows` and executes `stop` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the rows hold the click with a `componentId`, and the panel's Timeline shows no recording after the stop

### Requirement: Read tool masking and errors
Every `aurelia_read` result SHALL be masked by the Hide values pattern as the Timeline rows are. An unknown area or a missing required id SHALL return an `error` naming the areas or the id; every area about one component, and `route`, SHALL require an id; `activations` on Aurelia 1 SHALL say that Aurelia 1 has no pending activations.

#### Scenario: Store masked [unit]
- **WHEN** the store state holds `account: { token: 'x' }` and an agent reads `store`
- **THEN** the `token` value is `[hidden]`

#### Scenario: Unknown area [unit]
- **WHEN** an agent reads the area `cookies`
- **THEN** the result is an `error` naming all areas

#### Scenario: Id required [unit]
- **WHEN** an agent reads `route`, `dependencies` or `definition` without an id
- **THEN** the result is an `error` saying that area needs an id

#### Scenario: Dependency preview masked [unit]
- **WHEN** a dependency's instance preview holds `token: 'x'` and an agent reads `dependencies`
- **THEN** the `token` value is `[hidden]`

### Requirement: Updates and reactivity areas
`aurelia_read` SHALL read `updates` (the component's recent updates with their causes, and whether updates are tracked) and `reactivity` (cut at 20,000 characters with `truncated: true`) for one component id. A value or key note whose expression, target or property name matches the Hide values pattern SHALL be `[hidden]`, and so SHALL a value whose preview shows such a key and the key of a `repeat` keyed by such a property.

#### Scenario: Update of a hidden property [unit]
- **WHEN** a binding of `password` wrote and an agent reads `updates`
- **THEN** its value and previous value are `[hidden]`

#### Scenario: Both fixtures [e2e]
- **WHEN** an agent reads `reactivity` and `updates` of `counter`, a `path` and a tree with `depth` 1 on both fixtures
- **THEN** each result is an object without `error`
