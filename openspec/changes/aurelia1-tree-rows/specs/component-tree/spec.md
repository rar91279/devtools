## MODIFIED Requirements

### Requirement: Aurelia v1 tree walks the view controllers
For Aurelia v1 apps, `getComponentTreeV2()` SHALL return a `version: 1` snapshot built by walking aurelia-templating controllers from each `aurelia.root`: each controller's own view and the views in its element container's ViewSlot. Template controllers SHALL be rows ("Aurelia 1 template controller rows"). A custom element on a comment anchor SHALL be `containerless`. Ids SHALL be `getInstanceId(controller)`. With no v1 root the DOM-scan adapter SHALL be used.

#### Scenario: v1 controller walk
- **WHEN** `buildV1Tree` gets a fake root whose view holds a containerless element, a `repeat` with a `user-card` view, a custom attribute and a `router-view` whose slot holds a routed page view
- **THEN** the snapshot lists `plain-note` (containerless), `repeat` with `user-card` under it, the attribute and `router-view` under the root, and the routed page under `router-view`

#### Scenario: v1 fixture containerless row
- **WHEN** the Aurelia 1 fixture is open in real DevTools
- **THEN** the Components tree lists `plain-note` with the `containerless` badge, hovering its row outlines its rendered content, and selecting it fills the inspector

#### Scenario: v1 fallback to the DOM scan
- **WHEN** no app root is a v1 controller
- **THEN** `getComponentTreeV2()` adapts the DOM-scan tree

#### Scenario: v1 adapter
- **WHEN** the existing v1 tree fake (as used by current unit tests) is passed through the adapter
- **THEN** the result has `version: 1`, one node per v1 component with an `aui-N` id, and the same parent/child structure as `getComponentTree()`

## ADDED Requirements

### Requirement: Aurelia 1 template controller rows
In the Aurelia 1 snapshot a controller whose behavior lifts content (`if`, `else`, `with`, `repeat`, `replaceable`) SHALL be a row of kind `template-controller` named after its attribute, and the components of its views SHALL be its children.

#### Scenario: repeat and if [unit]
- **WHEN** `buildV1Tree` gets a fake root with a `repeat` holding two `user-card` views and an `if` holding a `toggled-panel` view
- **THEN** the snapshot has a `repeat` row of kind `template-controller` with two `user-card` children and an `if` row with `toggled-panel`

### Requirement: Aurelia 1 shadow root mark
In the Aurelia 1 snapshot a component whose host element or anchor is inside a shadow root SHALL have `inShadowRoot: true`.

#### Scenario: Child of a shadow DOM component [unit]
- **WHEN** `buildV1Tree` gets a fake `shadow-child` whose container element sits in the shadow root of `shadow-card`
- **THEN** `shadow-child` has `inShadowRoot: true` and `shadow-card` has `inShadowRoot: false`
