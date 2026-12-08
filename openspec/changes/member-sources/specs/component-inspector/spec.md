## ADDED Requirements

### Requirement: Watches list in Definition
On Aurelia 2, a Definition Watches row with a count above 0 SHALL expand to one line per watch: its expression (or "function") and Open in Sources and Open in editor for its callback. Aurelia 1 keeps "–".

#### Scenario: Watches list [e2e]
- **WHEN** `counter` is selected on the v2 fixture and Definition › Watches is expanded
- **THEN** it lists `value` and Open in Sources opens its `logValue` callback

#### Scenario: Watch rows [unit]
- **WHEN** the definition has two watches, one with a member-name callback and one with a function callback
- **THEN** the Watches row shows 2 and expands to two lines whose buttons ask `openMemberSource` and `openWatchSource`

### Requirement: Computed rows open their source
Each Computed row SHALL have Open in Sources and Open in editor at the right end of the row (shared `open-actions`), opening the getter, or the setter when the property has no getter, on Aurelia 1 and 2. A failure SHALL show "Could not open <name> in Sources: <reason>" where the Lifecycle hooks show theirs.

#### Scenario: Getter in Sources [unit]
- **WHEN** Open in Sources is clicked on the Computed row `doubled`
- **THEN** the debug host is asked `openMemberSource(id, 'doubled')`

#### Scenario: Setter-only accessor [unit]
- **WHEN** the hook reads the member source of an accessor with only a setter
- **THEN** it returns the setter's original function

#### Scenario: Observed getter [unit]
- **WHEN** Aurelia 2 has replaced the getter `doubled` with the instance accessor of its computed observer
- **THEN** the hook returns the class's getter, not the observer's accessor

#### Scenario: Both fixtures [e2e]
- **WHEN** Open in Sources is used on Computed `doubled` of `counter` on the v2 and the Aurelia 1 fixture
- **THEN** Sources opens at the getter

#### Scenario: Computed rows under the filter [e2e]
- **WHEN** the property filter on `counter` is `doub` and then a text only a value holds
- **THEN** the Computed row `doubled` shows for the first and is hidden for the second

### Requirement: Watch callbacks open their source
The hook SHALL answer `getWatchSource(componentId, index)` with the original of the watch's callback function, the member's source when the callback is a member name, and `{ error: 'Watch not found' }` for an unknown index.

#### Scenario: Function and member callbacks [unit]
- **WHEN** `getWatchSource` is asked for a watch with a function callback and for one with a member-name callback
- **THEN** it returns the function's original and the member's source

#### Scenario: Unknown index [unit]
- **WHEN** the index is past the watch list
- **THEN** it returns `{ error: 'Watch not found' }`

### Requirement: Event bindings open the called member
A Template section event binding whose expression is a call of a view-model method (`click.trigger="save()"`, Aurelia 1 `click.delegate`/`trigger` too) SHALL have Open in Sources and Open in editor for that method. Any other expression SHALL show no button.

#### Scenario: Member call [unit]
- **WHEN** the template snapshot reads `click.trigger="save()"` and `click.trigger="count = 1"`
- **THEN** the first carries member `save` and the second no member
