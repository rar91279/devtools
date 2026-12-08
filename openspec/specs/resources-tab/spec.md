# resources-tab Specification

## Purpose

Provides the Resources tab in the Aurelia panel, where users see the custom elements, custom attributes, value converters and binding behaviors an app registered, how many are rendered, where each is registered, and open their class.

## Requirements

### Requirement: Resources tab content
The panel SHALL offer a Resources tab listing the app's registered resources in four groups, "Custom elements (n)", "Custom attributes (n)", "Value converters (n)" and "Binding behaviors (n)". Each row SHALL show the resource name; a template controller SHALL be marked `tc`; a resource registered on one component's own container (Aurelia 2 `dependencies`, Aurelia 1 `<require>`) SHALL read "local to <component>"; element and attribute rows SHALL show the number rendered now or "not rendered".

#### Scenario: v2 fixture [e2e]
- **WHEN** the Resources tab opens on the v2 fixture
- **THEN** Custom elements lists `user-card` with its rendered count and Value converters is a group

#### Scenario: v1 fixture [e2e]
- **WHEN** the Resources tab opens on the v1 fixture
- **THEN** Custom elements lists the fixture's elements

### Requirement: Framework resources toggle
The tab SHALL offer a Framework toggle, off by default, that shows Aurelia's own resources when pressed. Its state SHALL persist.

#### Scenario: Framework off [unit]
- **WHEN** the tab opens with the default toggle
- **THEN** `if` and `repeat` are not listed, and pressing Framework lists them

### Requirement: Resource detail
Selecting a row SHALL show Class, Registered in (with Show in Services on Aurelia 2), Aliases and Open in Sources for the resource's class.

#### Scenario: Open the class [e2e]
- **WHEN** the user selects `user-card` and presses Open in Sources
- **THEN** Sources opens the `UserCard` class

### Requirement: Resource listing reads no instances
The hook's resource listing SHALL read definitions only and SHALL NOT resolve a resource key from a container, and SHALL finish within 50 ms on the v2 fixture with `stressItems` on.

#### Scenario: No get [unit]
- **WHEN** `listResources` runs on a fake container tree
- **THEN** no container `get` call is made

#### Scenario: Budget [e2e]
- **WHEN** `listResources` runs on the v2 fixture with `stressItems` on
- **THEN** the median of 7 runs is under 50 ms

### Requirement: Resources tab reads on demand
The tab SHALL read the resource list when it is shown and on Refresh, and SHALL mark itself stale on a tree change while hidden, reading once when shown again; it SHALL NOT read on a timer.

#### Scenario: Hidden during tree changes [unit]
- **WHEN** three tree changes arrive while the tab is hidden and the tab is then shown
- **THEN** exactly one resource read runs
