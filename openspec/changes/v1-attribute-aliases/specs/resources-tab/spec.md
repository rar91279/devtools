## ADDED Requirements

### Requirement: Aurelia 1 custom attribute aliases
On Aurelia 1, the Resources tab SHALL list a custom attribute once, named by its attribute name, with its aliases in the Aliases row, whatever name aurelia-templating registered first; Used in SHALL count uses through an alias. A behaviour without an own aliases array SHALL show Aliases "none".

#### Scenario: Alias registered first [unit]
- **WHEN** a v1 `ViewResources` has `hl` and then `highlight` registered for one behaviour whose `attributeName` is `highlight` and `aliases` is `['hl']`
- **THEN** one row is named `highlight` with aliases `['hl']`

#### Scenario: Prototype method is no alias [unit]
- **WHEN** a v1 behaviour has no own `aliases` (only the prototype method)
- **THEN** its row has aliases `[]` and the method is not called

#### Scenario: Aliases on the v1 fixture [e2e]
- **WHEN** the user opens Resources on the Aurelia 1 fixture and selects `highlight`
- **THEN** Aliases reads `hl` and Used in counts the uses through `highlight` and `hl`
