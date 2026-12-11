## Why

The Resources tab counts a resource as Aurelia's own when its class name is a known framework class name or has two characters or fewer. Bundlers shorten class names, so a minified app resource class of one or two characters shows as Framework and is hidden by default. The `shortcut:` at `resources.ts:53` names this, and the guide documents it (round 24 QA notes row).

Roadmap feature id: `resource-framework-names` (roadmap "Next: round 34", item 3). Dependencies: after item 4 (both rebuild `hook.js`; one bytes baseline at a time).

## What Changes

- A resource is framework when its class name is in `FRAMEWORK_NAMES` (as today) or its kind and registered name are one Aurelia 2 itself registers (`custom-attribute:if`, `value-converter:sanitize`, `binding-behavior:debounce`, `custom-element:au-compose`, …). The length rule and its `shortcut:` go.
- `scripts/gen-framework-names.ts` also writes `FRAMEWORK_RESOURCES` from the same `tmp/aurelia/packages` sources.
- An app resource that reuses a framework kind and name counts as framework (it replaces the framework one); the guide says so.

Aurelia 1: no change; its framework test is separate.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `resources-tab`: ADDED "Framework resources by registered name".

## Impact

`src/hook/resources.ts` (`isV2Framework` and its caller), `src/hook/framework-names.ts` (generated), `scripts/gen-framework-names.ts`, `tests/hook-resources.spec.ts`, a new pinned-set test, `tests/hook-build.spec.ts` (bar unchanged), `e2e/tests/resources*-devtools.spec.ts`, `docs/user-guide.md` (Resources, and the Services "(minified)" sentence if it refers to resources), `docs/antora/modules/ROOT/pages/resources.adoc`. Not a recording path; no permission, dependency or pre-hook byte.
