## MODIFIED Requirements

### Requirement: Definition section
The inspector SHALL show a "Definition" section, collapsed by default, between Slots and Template, read through the hook's `getDefinition(id)` from public definition fields only. Rows in order: Name, Aliases, Containerless, Shadow DOM (`open`, `closed`, `none`), Native <slot>, Capture, Dependencies (count; names in the title) and Watches (count). Aurelia 1 reads Name, Containerless and Shadow DOM from the behavior resource. Missing or empty fields, and element-only fields of attributes, show "–".

#### Scenario: Aurelia 2 element [e2e]
- **WHEN** `shadow-card` is selected in the real DevTools panel and Definition is expanded
- **THEN** it shows "Name: shadow-card", "Containerless: No" and "Shadow DOM: open"

#### Scenario: Aurelia 1 element [e2e]
- **WHEN** `plain-note` is selected on the Aurelia 1 fixture
- **THEN** the rows read Name plain-note, Aliases –, Containerless Yes, Shadow DOM none, and – for Native <slot>, Capture, Dependencies and Watches


## ADDED Requirements

### Requirement: Native slot row title
The Definition row Native <slot> SHALL carry the title "Uses shadow DOM <slot> elements. <au-slot> projections are listed under Slots.", and no Definition row SHALL read "Has slots".

#### Scenario: Native slot row [unit]
- **WHEN** the definition of a component that projects into `<au-slot>` and has no shadow-DOM `<slot>` is shown
- **THEN** the row reads "Native <slot>: No" with the title above, and no row reads "Has slots"


### Requirement: Aurelia 1 literal keys in template values
The hook SHALL evaluate Aurelia 1 constant nodes (`LiteralPrimitive`, `LiteralString`) like Aurelia 2 `PrimitiveLiteral` when it reads a binding's member value, so a keyed access with a constant key has a value in the Template section on both versions.

#### Scenario: Aurelia 1 keyed access [unit]
- **WHEN** the hook reads the value of an Aurelia 1 binding `items[0].name` whose key node is a `LiteralPrimitive` 0
- **THEN** the binding's member value is `items[0]`
