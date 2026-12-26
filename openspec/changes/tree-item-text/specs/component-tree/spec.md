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
A component SHALL have no item text when the name of the repeat's key is a hidden key, or when its text holds the value of a property with a hidden name, of the component, of the repeated item or of the repeat's local. A hidden name whose value only a getter knows, or whose value is an object, SHALL also leave the text out. New keys SHALL make the panel read the tree again.

#### Scenario: Hidden property [unit]
- **WHEN** the component's text is the value of its property `token` and Hide values holds `token`
- **THEN** it has no item text

#### Scenario: Hidden value of the item [unit]
- **WHEN** `name-card` shows `user.token` through its bindable `name`
- **THEN** it has no item text
