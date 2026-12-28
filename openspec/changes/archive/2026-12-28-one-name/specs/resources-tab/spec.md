## MODIFIED Requirements

### Requirement: Used in
The resource detail SHALL show the section "Used by components", listing the rendered components whose templates use the resource, one row per name ("Used in by name"), at most 200 names then "and n more". Its count slot SHALL show the component count (instances), or "none" as in "Empty sections close with none". Its header SHALL carry the title "Counts cover what is rendered now. Hidden branches (if false, other routes) are not counted."

#### Scenario: Value converter [e2e]
- **WHEN** the user selects a value converter used by one fixture component and picks that component under Used by components
- **THEN** Components selects that component

#### Scenario: Not rendered [unit]
- **WHEN** a resource has no use in the rendered tree
- **THEN** the Used by components header shows "none", the section has no body and no text says "unused"

### Requirement: Used in title points at recording
For a value converter, the "Used by components" header title SHALL add "Record the Timeline to see which bindings call it.".

#### Scenario: Converter title [unit]
- **WHEN** a value converter's detail opens
- **THEN** the "Used by components" header title ends with "Record the Timeline to see which bindings call it."

### Requirement: Aurelia 1 custom attribute aliases
On Aurelia 1, the Resources tab SHALL list a custom attribute once, named by its attribute name, with its aliases in the Aliases row, whatever name aurelia-templating registered first; Used by components SHALL count uses through an alias. A behaviour without an own aliases array SHALL show Aliases "none".

#### Scenario: Alias registered first [unit]
- **WHEN** a v1 `ViewResources` has `hl` and then `highlight` registered for one behaviour whose `attributeName` is `highlight` and `aliases` is `['hl']`
- **THEN** one row is named `highlight` with aliases `['hl']`

#### Scenario: Prototype method is no alias [unit]
- **WHEN** a v1 behaviour has no own `aliases` (only the prototype method)
- **THEN** its row has aliases `[]` and the method is not called

#### Scenario: Aliases on the v1 fixture [e2e]
- **WHEN** the user opens Resources on the Aurelia 1 fixture and selects `highlight`
- **THEN** Aliases reads `hl` and Used by components counts the uses through `highlight` and `hl`

### Requirement: Calls while recording
A value converter's detail SHALL show the section "Called by" after "Used by components" when the hook counted calls for it, one row per caller: the component link (when known), the expression, the target (Aurelia 2), `fromView` for `fromView` calls, and the call count in words. Its count slot SHALL show the number of callers, and "and n more" SHALL follow the capped list. Without counted calls the section SHALL be hidden. Aurelia 1 and Aurelia 2.

#### Scenario: No calls [unit]
- **WHEN** a value converter's detail opens and `getConverterCalls` returns no calls
- **THEN** there is no "Called by" section

#### Scenario: Row words [unit]
- **WHEN** a caller `home-page` called `msg|probeLocale` on `text` three times, and an unknown caller once in `fromView`
- **THEN** the rows read "home-page · msg|probeLocale → text · 3 calls" and "value | upper · fromView · 1 call", the second without a leading separator

#### Scenario: Calls in Chrome [e2e]
- **WHEN** the user records the Timeline, uses the fixture page that renders a converter, stops, and opens that converter in Resources, on each fixture
- **THEN** "Called by" lists the calling component with its expression and a call count, and its link selects the component in Components

### Requirement: Used in by name
A row of "Used by components" SHALL read "<component> · <n> instances · <n> rendered" (value converters and binding behaviors "used <n> times") and SHALL be a link with the title "Select the first <component> in Components". The page SHALL count the instances of every name, also when more than 200 components use the resource.

#### Scenario: Two instances [unit]
- **WHEN** two `counter` components each render the resource once
- **THEN** one row reads "counter · 2 instances · 2 rendered"
