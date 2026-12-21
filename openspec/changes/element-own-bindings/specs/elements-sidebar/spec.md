## ADDED Requirements

### Requirement: Selected element's own bindings
When the selected element is inside a component but is not its host, the hook SHALL find the component's template bindings that target the element: property, attribute, event and ref bindings on it, interpolations on it or on a text node child, and bindings to a custom attribute hosted on it, including those in rendered template-controller views (at most 200 views). It SHALL run only for the Elements selection and SHALL NOT create an observer or evaluate an expression. Aurelia 1 and Aurelia 2.

#### Scenario: Binding inside an if view [unit]
- **GIVEN** a `button` inside `counter` whose `click.trigger` sits in a rendered `if` view
- **WHEN** the selection is read
- **THEN** the result lists that binding with its expression, kind and target

### Requirement: Note names the element's bindings
When the selected element has own bindings, the containing-component note SHALL add "Its bindings: " and up to three of them as written, then "and N more". Without bindings the note SHALL be as before.

#### Scenario: Button inside counter [unit]
- **GIVEN** the selection is a `button` inside `counter` with `click.trigger="increment()"` and the text `${label}`
- **WHEN** the selection is read
- **THEN** the note reads "Showing counter, the component that contains button.increment. Its bindings: click.trigger="increment()", ${label}."

#### Scenario: More than three [unit]
- **WHEN** the selected element has five bindings
- **THEN** the note names three and ends "and 2 more."

#### Scenario: Plain element without bindings [unit]
- **WHEN** the selection is a `div` with no binding inside `user-card`
- **THEN** the note reads "Showing user-card, the component that contains div.card." with no further sentence

#### Scenario: Element bindings in Chrome [e2e]
- **WHEN** the user selects the increment button inside `counter` in the Elements panel on each fixture
- **THEN** the Aurelia pane's note names its `click.trigger` binding and Internals › Template marks the `click` row
