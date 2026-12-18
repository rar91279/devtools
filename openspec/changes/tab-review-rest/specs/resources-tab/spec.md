## MODIFIED Requirements

### Requirement: Resource detail
Selecting a row SHALL show a facts list (see `devtools-panel` "Detail facts") with Class, Registered in (on Aurelia 2 the container name is the link to Services, with no separate Show in Services button) and Aliases only when the resource has aliases, and Open in Sources for the resource's class.

#### Scenario: Open the class [e2e]
- **WHEN** the user selects `user-card` and presses Open in Sources
- **THEN** Sources opens the `UserCard` class

#### Scenario: No aliases [unit]
- **WHEN** a resource without aliases is selected
- **THEN** the facts list has no Aliases row

### Requirement: Used in
The resource detail SHALL list under "Used in" the rendered components whose templates use the resource, each as "<component> · <n> rendered" (value converters and binding behaviors "used <n> times"), a link that selects the component in Components, at most 200 then "and n more". The section header SHALL carry the title "Counts cover what is rendered now. Hidden branches (if false, other routes) are not counted.", not a visible note. With no use it SHALL read "Not used in what is rendered now."

#### Scenario: Value converter [e2e]
- **WHEN** the user selects a value converter used by one fixture component and picks that component under Used in
- **THEN** Components selects that component

#### Scenario: Not rendered [unit]
- **WHEN** a resource has no use in the rendered tree
- **THEN** Used in reads "Not used in what is rendered now." and no text says "unused"

### Requirement: Resources tab content
The panel SHALL offer a Resources tab listing the app's registered resources in four groups, "Custom elements (n)", "Custom attributes (n)", "Value converters (n)" and "Binding behaviors (n)". Each row SHALL show the resource name; a template controller SHALL be marked `tc`; a resource local to one component (Aurelia 2 `dependencies`, Aurelia 1 `<require>`) SHALL show "local", titled "local to <component>"; element and attribute rows SHALL show the number rendered now or "not rendered".

#### Scenario: v2 fixture [e2e]
- **WHEN** the Resources tab opens on the v2 fixture
- **THEN** Custom elements lists `user-card` with its rendered count and Value converters is a group

#### Scenario: v1 fixture [e2e]
- **WHEN** the Resources tab opens on the v1 fixture
- **THEN** Custom elements lists the fixture's elements
