## ADDED Requirements

### Requirement: Unobserved state without rows
When Reactivity has no rows but the component has state Aurelia does not observe, the section SHALL list it, one line per name, at most five, then "and <n> more", and once below: "Reads inside a method called from the template are not tracked." The heading SHALL have no count then. Services, functions, nodes, class instances and fields only the view writes SHALL be left out.

#### Scenario: Field read in a method [unit]
- **WHEN** `delivery-picker` on Aurelia 2 has only `method`, which its template reads through `label()`
- **THEN** the section reads "method: not observed. Changing it does not update the view. Bind it directly, make it @observable, or @watch it." and the line about methods, and the heading shows no "0"

#### Scenario: Aurelia 1 [unit]
- **WHEN** the same component runs on Aurelia 1
- **THEN** the fix reads "Bind it directly or make it @observable (or use BindingEngine.propertyObserver)."

#### Scenario: Eight names [unit]
- **WHEN** a component has eight such fields
- **THEN** five lines are shown and then "and 3 more"

#### Scenario: Only code fields [unit]
- **WHEN** a component has only an injected service and a function
- **THEN** the section says "This component has no bound or observed properties."

## MODIFIED Requirements

### Requirement: Data flow states
Loading SHALL dim the previous rows with the busy bar; an error SHALL show a `state-notice` with Retry; a component with no rows and no unobserved state SHALL show "This component has no bound or observed properties."; a stale component SHALL keep its last rows. The header title SHALL be the one in "Reactivity section title".

#### Scenario: Empty [unit]
- **WHEN** `getDataFlow` returns no chains
- **THEN** the section shows "This component has no bound or observed properties."
