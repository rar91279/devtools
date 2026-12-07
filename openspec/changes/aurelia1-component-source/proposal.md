## Why

On Aurelia 1 the inspector header shows only "Elements": Open in Sources, Open in editor and Alt+O / Alt+Shift+O are missing, although the view-model class is one property away (`behavior.target`). Aurelia 1 parity part 1 (architecture §22 R16-5, "C: full parity").

Roadmap feature id: `aurelia1-component-source` (roadmap "Next: round 18", item 1; architecture §24 R18-1).
Dependencies: none.

## What Changes

- The hook finds the class of an Aurelia 1 custom element or custom attribute: `behavior.target`, else `viewModel.constructor`.
- `getComponentType` and `definitionInfo.hasType` use it, so the existing Sources and editor flows open v1 classes.
- The inspector shows Sources, Editor and their menu items on Aurelia 1.

Aurelia 2: unchanged.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-source-navigation`: REMOVED "Aurelia 1 hides unsupported header actions"; ADDED "Aurelia 1 component class", "Header actions on Aurelia 1".

## Impact

`src/hook/v1.ts` (`v1ComponentType`), `src/hook/overlay.ts` (`getComponentType`), `src/hook/definition.ts` (`hasType`), `src/sidebar/components/inspector-view.ts` (`showOpenActions`), unit tests, `e2e/tests/aurelia1-devtools.spec.ts`. User guide "Aurelia 1 limitations"; Antora `components.adoc`, `aurelia-1.adoc`.
