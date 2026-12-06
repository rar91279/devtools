## ADDED Requirements

### Requirement: Aurelia 1 hides unsupported header actions
For Aurelia 1 components, or a hook without `getComponentType`, Open in Sources and Open in editor SHALL not be rendered in the header or the menu. Reveal in Elements SHALL keep working for v1 custom elements with a host element.

#### Scenario: Aurelia 1 component [unit]
- **WHEN** the selected component is from an Aurelia 1 app
- **THEN** the header has "Elements" and no "Sources" or "Editor"

## REMOVED Requirements

### Requirement: Narrow layout menu
**Reason**: Covered by `component-inspector` "Header actions in words" (below 260 px the buttons move into the menu).
**Migration**: None.

### Requirement: Aurelia 1 availability
**Reason**: Replaced by "Aurelia 1 hides unsupported header actions" (hidden instead of disabled).
**Migration**: None.
