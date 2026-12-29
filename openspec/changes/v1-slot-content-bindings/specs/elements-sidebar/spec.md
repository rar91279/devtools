## MODIFIED Requirements

### Requirement: Selected element's own bindings
When the selected element is inside a component but is not its host, the hook SHALL find the component's template bindings that target the element: property, attribute, event and ref bindings on it, interpolations on it or on a text node child, and bindings to a custom attribute hosted on it, including those in rendered template-controller views (at most 200 views). It SHALL run only for the Elements selection and SHALL NOT create an observer or evaluate an expression. Aurelia 1 and Aurelia 2.

#### Scenario: Binding inside an if view [unit]
- **GIVEN** a `button` inside `counter` whose `click.trigger` sits in a rendered `if` view
- **WHEN** the selection is read
- **THEN** the result lists that binding with its expression, kind and target

#### Scenario: Element directly in the template [unit]
- **WHEN** the selected element of an Aurelia 1 component has no element of the template around it, or stands in the default content of a slot
- **THEN** the note names the component and the bindings of the element, as for an element further inside
