## MODIFIED Requirements

### Requirement: Values of recent updates
Each recent update SHALL hold the value its binding wrote and the value the same binding wrote before; for its first write what the target held, read without a getter of the app, or none where that is not sure. A primitive SHALL be held as it is (strings cut to 200 characters), an object or function through a weak reference. A write that passes no value SHALL hold none (`let`), or what "Result of a write without a value" says (an Aurelia 2 attribute interpolation). On Aurelia 1 and Aurelia 2.

#### Scenario: Previous value of the same binding [unit]
- **WHEN** the `${count}` binding writes 3 and then 4 while enabled
- **THEN** the newest entry has `value: '4'` and `previous: '3'`

#### Scenario: First write [unit]
- **WHEN** the text shows 3 and `${count}` writes 1 for the first time since tracking started
- **THEN** the entry has `previous: '3'` and `value: '1'`, without quotes around the text, because a text node holds a number as text too

#### Scenario: First write to an element or a child [unit]
- **WHEN** the first write goes to `input.value`, to `disabled` or to a bindable that Aurelia observes
- **THEN** `previous` is what the property held, not an older attribute

#### Scenario: Not sure [unit]
- **WHEN** the text was empty and a number is written, a radio button's `checked` gets a text, the binding switches one class, or a text in the page gives way to an object
- **THEN** the entry has no `previous`

#### Scenario: First write after typing [unit]
- **WHEN** the user types into a field with `value.bind` or ticks a box with `checked.bind`, so the target already holds what is written (a field with "5" for the number 5 too)
- **THEN** the entry of the field has no `previous`, and the entry of a text bound to the same property has the old value

#### Scenario: First update in Chrome [e2e]
- **WHEN** Track updates is turned on and the user clicks increment once, on both fixtures
- **THEN** the row reads "value in text: 0 → 1", and one row names `counter-badge.count`

#### Scenario: Getter on the target [unit]
- **WHEN** the target property is a getter of the app
- **THEN** the entry has no `previous` and the getter did not run

### Requirement: Describe recent updates
`getRecentUpdates(componentId)` SHALL return the entries newest first as `{ t, target, expression }`: `target` is "text" for a text node, `<name>.<property>` for a child component's bindable and `<tag>.<property>` for an element; `expression` is the unparsed binding expression cut to 120 characters. On Aurelia 1 the target SHALL come from the binding's `targetProperty`, with the name of the child for a bindable, and the expression from its `sourceExpression`.

#### Scenario: Description [unit]
- **WHEN** a content binding for `${value}` and a property binding `value.bind="user.name"` on an `input` update
- **THEN** the entries read `{ target: 'text', expression: 'value' }` and `{ target: 'input.value', expression: 'user.name' }`

#### Scenario: Aurelia 1 description [unit]
- **WHEN** an Aurelia 1 interpolation binding for `${count}` on a text node updates
- **THEN** the entry reads `{ target: 'text', expression: 'count' }`

#### Scenario: Aurelia 1 child [unit]
- **WHEN** `count.bind="value"` on `counter-badge` updates on Aurelia 1
- **THEN** the target is `counter-badge.count`
