## Why
A forgotten `<import>` leaves a dead tag in the page without any error. Research item P7, authorized. Feature: Overview. Depends on: nothing.

## What Changes
- The Overview's "This page" list names tags that an Aurelia template contains but that nobody registered, for example "<user-crad> in app is not registered", with a link to the component.
- Nothing is shown when there is none.

Aurelia 1: same, against the `view.viewFactory.template` of each component.

## Capabilities
### Modified Capabilities
- `overview-tab`: one more item in "This page", one more read.

## Impact
New `src/hook/unknown-elements.ts`, `install.ts`, `sidebar-debug-host.ts`, `overview-tab`. Budget 1,000 hook bytes (sketch: 848).
