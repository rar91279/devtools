## REMOVED Requirements

### Requirement: Aurelia 1 hides unsupported header actions
**Reason**: Aurelia 1 classes are found through `behavior.target` (`aurelia1-component-source`).
**Migration**: None; see "Header actions on Aurelia 1".

## ADDED Requirements

### Requirement: Aurelia 1 component class
For an Aurelia 1 controller, `getComponentType` SHALL return `behavior.target` when it is a function, else `viewModel.constructor` when it is a function other than `Object`, else `null`; `definitionInfo` SHALL set `hasType` to whether that class exists. Custom elements and custom attributes alike.

#### Scenario: behavior.target [unit]
- **WHEN** a v1 controller's `behavior.target` is the class `Counter`
- **THEN** `getComponentType` returns `Counter` and `hasType` is true

#### Scenario: Fallback [unit]
- **WHEN** `behavior.target` is missing and the view-model is a `Counter` instance
- **THEN** `getComponentType` returns `Counter`

#### Scenario: Plain object [unit]
- **WHEN** `behavior.target` is missing and the view-model is a plain object
- **THEN** `getComponentType` returns `null` and `hasType` is false

### Requirement: Header actions on Aurelia 1
On Aurelia 1, Open in Sources and Open in editor SHALL be rendered in the inspector header and the More actions menu, with Alt+O and Alt+Shift+O, exactly as on Aurelia 2, whenever `hasType` is not false. Reveal in Elements SHALL keep working.

#### Scenario: Header [unit]
- **WHEN** the selected component is from an Aurelia 1 app with `hasType: true`
- **THEN** the header has "Elements", "Sources" and "Editor"

#### Scenario: Open in Sources [e2e]
- **WHEN** in real DevTools on the v1 fixture the user selects `counter` and presses Sources
- **THEN** the Sources panel opens `counter.js` at the `Counter` class
