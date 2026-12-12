## MODIFIED Requirements

### Requirement: Downstream through template-controller views
When a binding that reads the property targets a template controller (such as `repeat`, `with` or `if`), `to` SHALL add a hop for the controller (`controller: true`) and continue into its rendered views: a view binding SHALL count when its root name resolves to a frame a followed `repeat` or `with` added or to the owner's property. View hops SHALL carry their depth. Identical view hops SHALL be grouped (`in each of <n> items`); at most 200 views SHALL be read, then `and <n> more`.

#### Scenario: Repeat into a child [unit]
- **GIVEN** app renders `<user-card repeat.for="user of users" name.bind="user.name">` with 4 users
- **WHEN** `getDataFlow` runs for app's `users`
- **THEN** `to` holds `repeat · user of users` and, at depth 1, `user-card · name` with note `in each of 4 items`

#### Scenario: Cap [unit]
- **WHEN** a repeat renders 250 views
- **THEN** 200 views are read and the hops end with a hop carrying `more: 50`, shown as `and 50 more`

#### Scenario: Rendered branch only [unit]
- **WHEN** `if.bind="open"` renders its `else` view
- **THEN** only the `else` view's bindings are followed

#### Scenario: Controller that does not read the value [unit]
- **WHEN** a view holds `<div if.bind="open"><span>${user.name}</span></div>` and `getDataFlow` runs for `user`
- **THEN** `to` holds `if · open` and, at depth 1, the text hop `user.name`

### Requirement: Downstream views on Aurelia 1
On Aurelia 1, `to` SHALL follow `repeat` view slots and the single view of `with` and `if` the same way, including a template controller whose own bound property does not read the value (kept only with an inner hop), and the template controllers of the component's own view SHALL add their bound properties to the chains. A child listed inside a view SHALL NOT be listed again at the component's own level.

#### Scenario: Aurelia 1 repeat [unit]
- **WHEN** an Aurelia 1 `repeat.for="user of users"` renders a `user-card` with `name.bind="user.name"` in each of 4 views
- **THEN** `to` for app's `users` holds `repeat · user of users` and, at depth 1, `user-card · name` with note `in each of 4 items`, and a child in an `if` view is listed once, under the `if` hop

#### Scenario: Aurelia 1 unread if [unit]
- **WHEN** an Aurelia 1 `if.bind="open"` view holds `${user.name}` and `getDataFlow` runs for `user`
- **THEN** `to` holds `if · open` and, at depth 1, the text hop `user.name`

#### Scenario: Fixture unread if [e2e]
- **WHEN** Data flow is read on the fixture component with an unread `if` around an owner read, on the v2 and v1 fixtures
- **THEN** Goes to shows the `if` hop with the inner hop one step under it

## ADDED Requirements

### Requirement: Unread template controllers are entered
A template controller whose own binding does not read the property SHALL still be entered, after the bindings of the same view that do read it, and its hop SHALL be kept only when its views hold at least one hop. Its views SHALL count against the same 200-view cap.

#### Scenario: Unread controller without inner reads [unit]
- **WHEN** a `repeat` whose binding does not read `user` renders views that do not read it either
- **THEN** `to` holds no hop for that `repeat`

#### Scenario: Read controllers first under the cap [unit]
- **WHEN** an unread `repeat` with 300 views comes before a read `if` in the same view
- **THEN** the `if`'s views are read and its inner hops are listed
