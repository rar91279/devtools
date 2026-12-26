## ADDED Requirements

### Requirement: Item text of a repeated component
The hook SHALL answer, by component id, the item text of each custom element directly in the view of a `repeat`: on Aurelia 2 the value of the repeat's key when it is a text or a number, else, and on Aurelia 1 always, its first text on the page, on one line. A text of one or two characters without a digit, such as initials, SHALL count only when there is no other. It SHALL hold at most 20 characters.

#### Scenario: Text [unit]
- **WHEN** `user-card` in a `repeat` without a key renders "J" and then "John Doe"
- **THEN** its item text is "John Doe"

#### Scenario: Key [unit]
- **WHEN** the `repeat` on Aurelia 2 has `key: id` and the item's id is 7
- **THEN** the item text is "7"

#### Scenario: Not repeated [unit]
- **WHEN** a component stands outside a `repeat`, or behind an `if` inside it
- **THEN** it has no item text

### Requirement: Item texts are a read of their own
The tree snapshot SHALL carry no item text, so that a long list delays no row. The read SHALL run no getter that Aurelia does not already run, and one component that cannot be read SHALL leave the others their texts.

#### Scenario: Getter of the app [unit]
- **WHEN** a repeated item has a getter that no binding reads
- **THEN** reading the texts does not run it

### Requirement: Hide values and item texts
A component SHALL have no item text when the name of the repeat's key is a hidden key, or when its text, the key's value included, holds the value of a property with a hidden name, or a part of that value with at least four characters. A hidden name whose value only a getter knows, or whose value is an object, SHALL also leave the text out. New keys SHALL make the panel read the tree again.

#### Scenario: Hidden property [unit]
- **WHEN** the component's text is the value of its property `token` and Hide values holds `token`
- **THEN** it has no item text

#### Scenario: Hidden value of the item [unit]
- **WHEN** `name-card` shows `user.token` through its bindable `name`
- **THEN** it has no item text

#### Scenario: Hidden value deep in the item [unit]
- **WHEN** the component shows `entry.auth.password`
- **THEN** it has no item text

#### Scenario: Hidden value of a component inside [unit]
- **WHEN** `wrap-row` shows its text through a `token-row` in its template, whose property `token` holds it
- **THEN** it has no item text

#### Scenario: Part of a hidden value [unit]
- **WHEN** the component shows the first ten characters of its property `token`
- **THEN** it has no item text

#### Scenario: Key with a hidden value [unit]
- **WHEN** the `repeat` has `key: id`, and the item's `id` and `token` are both "abc-1"
- **THEN** the component has no item text

### Requirement: Where hidden values are looked for
For item texts, hidden values SHALL be looked for in the repeated item, the repeat's local, the component and every component rendered inside it, and in the objects, lists and Maps in them, five levels deep. An instance of a class in a component's property SHALL NOT be entered, because it is often a service. An object with more than 100 hidden values below it SHALL leave the text out.

#### Scenario: Service in a property [unit]
- **WHEN** a component's property holds an instance of a class with a property `session`, and Hide values holds `session`
- **THEN** the component keeps its item text
