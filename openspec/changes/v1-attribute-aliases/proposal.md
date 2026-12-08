## Why

Aurelia 1 custom attributes can have aliases (`@customAttribute('highlight', undefined, ['hl'])`, or `aliases` in a `$resource` config). aurelia-templating registers each alias as another name for the same resource. The Resources tab lists such an attribute under whichever name came first and says Aliases "none"; the inspector's Definition shows "–"; the guide says Aurelia 1 has no aliases. That is a wrong answer on Aurelia 1, the round's first priority.

Roadmap feature id: `v1-attribute-aliases` (roadmap "Next: round 28", item 1). Dependencies: none.

## What Changes

- Resources (Aurelia 1): an attribute row is named by its `attributeName` and lists its aliases; Used in counts uses through an alias.
- Definition (Aurelia 1): Aliases lists a custom attribute's aliases; elements keep "–".
- Definition Dependencies (Aurelia 1) list a `<require>`d aliased attribute once.
- The v1 fixture's `highlight` gets the alias `hl` and one use through it.
- The v2 "local to service-scope" Show in Services gets the e2e a backlog note asked for.
- Guide and Antora drop "there are no aliases" for Aurelia 1.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `resources-tab`: ADDED "Aurelia 1 custom attribute aliases".
- `component-inspector`: ADDED "Aurelia 1 definition aliases".

## Impact

`src/hook/resources.ts` (`listV1`), `src/hook/definition.ts` (`definitionInfo`, `v1Dependencies`), their unit specs, `e2e/fixtures/aurelia1-app/src/attributes/highlight.js` and `app.html`, `e2e/tests/resources-devtools.spec.ts`, `docs/user-guide.md` (:355, :2138), Antora `aurelia-1.adoc` and `resources.adoc`. No permission, dependency or pre-hook byte.
