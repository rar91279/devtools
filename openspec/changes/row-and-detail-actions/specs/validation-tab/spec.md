## MODIFIED Requirements

### Requirement: Fields no controller sees
On Aurelia 2 the tab SHALL find property bindings with the `validate` binding behavior that no listed controller has registered, and show the notice "N fields have & validate but no controller" above the list, naming each field's element and component, with "Elements" (title "Reveal the first of these fields in Elements") revealing the first in Elements and a hint to use `newInstanceForScope(IValidationController)`. Aurelia 1 shows no notice (aurelia-validation throws).

#### Scenario: Unscoped controller [unit]
- **WHEN** a view-model holds a controller from `resolve(IValidationController)` and its template binds `value.bind="email & validate"`
- **THEN** the notice names that input and its component
