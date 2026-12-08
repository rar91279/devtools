## Why

Each injected dependency in Internals › Dependency injection shows its name and, at the end of the row, a separate "Show in Services" text button; the container hierarchy right below already makes the owner's name itself the link. One pattern per section, and a shorter row in the narrow Elements pane.

Roadmap feature id: `dependency-name-links` (roadmap "Next: round 27", item 4; backlog #94). Dependencies: none.

## What Changes

- The dependency name (`instanceName`, else the key name) becomes the link (`link-btn`, title and `aria-label` "Show <name> in Services"); the separate button goes.
- Where Show in Services is not available (the Elements pane, a read-only inspector) the name stays plain text, as today.
- Aurelia 1 and 2 (same rows). Guide and specs say "the dependency's name is a link to Services".

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: MODIFIED "Show an injected dependency in Services".
- `devtools-panel`: MODIFIED "One name per action".
- `services-tab`: MODIFIED "Inspector links to Services".

## Impact

`src/sidebar/components/inspector-view.html|ts` (Injected rows, `canShowRegistration`, `showDependency`), the DI styles if the link needs the `container-owner` look, unit and e2e tests that click the button, `docs/user-guide.md`, Antora, DI docs screenshots. No permission, dependency or pre-hook byte.
