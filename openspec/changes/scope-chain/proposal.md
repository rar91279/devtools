## Why

The inspector cannot say which scope supplies a name a binding reads, and its "Repeat context" section is wrong on both versions today (found by reading, `docs/team/explore-round-21.md` §2; the first failing tests confirm them):

- Aurelia 2: for a custom element inside a repeat, Repeat context is empty. The section reads `controller.scope.overrideContext`, but a custom element's own scope is a boundary created with an empty override context (runtime-html index.dev.mjs:4787); `$index` lives on `controller.scope.parent` (index.dev.mjs:4995-5008). The fixture hint at `e2e/fixtures/aurelia-app/src/app.html:25` promises "Repeat context ($index)" for user-card.
- Aurelia 1: Repeat context shows `$index` and the other values but not the item (`user`), which is on the bindingContext (aurelia-templating-resources.js:434-446).
- Binding scope is read as `binding.scope || binding._scope || binding.$scope`; production Aurelia 2 builds mangle `_scope` to `s` (architecture §1.4). `getFromScope` checks the bindingContext before the override context and ignores `isBoundary`, unlike Aurelia (runtime index.dev.mjs:174-205).

Roadmap feature id: `scope-chain` (roadmap "Next: round 21", item 1; backlog deferred-round-3 #8; architecture R21-1). Round 21 item 2 `data-flow-scopes` builds on its module.

Dependencies: round 20 `hook-value-modules` (`getFromScope` in `src/hook/expression.ts`) and `hook-install-wiring` (`overrideContextOf`, `extractOverrideContext`, `resolveOverrideContextFromNode` in `src/hook/component-info.ts`).

## What Changes

- New hook module `src/hook/scope-chain.ts` (`scopeOf`, `whereIs`, `framesOf`) and hook method `getScopeChain({ componentId } | { nodeId })`, Aurelia 1 and 2.
- New Internals subsection "Scope chain" after Reactivity, hidden when the chain has only the component's own frame.
- Repeat context reads the nearest repeat or `with` frame: v2 shows data for a component in a repeat, v1 adds the item.
- Binding scope reads use `_scope ?? s`; `getFromScope` follows Aurelia's lookup order.

## Capabilities

### New Capabilities
- `scope-chain`: the hook's scope chain snapshot and name lookup.

### Modified Capabilities
- `component-inspector`: ADDED "Scope chain section", "Repeat context reads the nearest item scope".

## Impact

`src/hook/scope-chain.ts` (new), `src/hook/component-info.ts`, `src/hook/expression.ts`, `src/hook/install.ts` (one method), `src/shared/types.ts`, `src/sidebar/sidebar-debug-host.ts`, `src/sidebar/components/inspector-view.ts|html`, `src/sidebar/styles/inspector-internals.css`; tests `tests/hook-scope-chain.spec.ts` (new), `tests/inspector-view.spec.ts`; e2e on both fixtures; `docs/user-guide.md`. No new permission, dependency or pre-hook bytes.
