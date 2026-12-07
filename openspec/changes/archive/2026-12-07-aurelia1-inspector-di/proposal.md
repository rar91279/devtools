## Why

On Aurelia 1 the inspector's Dependency injection says "Not available for Aurelia 1." and Show in Services is missing, although the Services tab already lists v1 containers and registrations. Aurelia 1 parity part 1 (architecture §22 R16-5).

Roadmap feature id: `aurelia1-inspector-di` (roadmap "Next: round 18", item 2; architecture §24 R18-2).
Dependencies: none.

## What Changes

- The DI section lists a v1 component's injected dependencies, their providing container, an existing instance, the container hierarchy and the available services.
- The v1 path never calls `container.get`, so inspecting never creates an instance.
- `findContainerId` finds a v1 component's container through the DOM, so Show in Services (per dependency and Alt+S) lands on the right container.
- "Not available for Aurelia 1." and the reason `v1` are removed.

Aurelia 2: unchanged.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `di-introspection`: MODIFIED "DI data states why it is unavailable"; ADDED "Aurelia 1 dependencies".
- `detection-status-ui`: MODIFIED "DI section shows why it is empty".
- `component-inspector`: ADDED "Show in Services on Aurelia 1".
- `service-registry-inspection`: ADDED "Aurelia 1 container lookup".

## Impact

`src/hook/install.ts` (`extractEnhancedDISnapshot`, `extractDependencies`), `src/hook/v1.ts` or `src/hook/v1-di.ts` (v1 reader), `src/hook/services.ts` (`findContainerId`), `src/shared/types.ts` (`EnhancedDISnapshot.version`, `DIUnavailableReason`), `src/sidebar/components/inspector-view.ts` (`canShowContainer`, messages), unit tests, `e2e/tests/aurelia1-devtools.spec.ts`. User guide "Dependency injection", "Aurelia 1 limitations"; Antora `components.adoc`, `aurelia-1.adoc`.
