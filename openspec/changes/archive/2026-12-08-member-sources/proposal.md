## Why

The inspector opens lifecycle hooks, router hooks and Reactivity listeners in Sources, but not a getter in Computed, a `@watch` callback or the method an event binding calls, so the code behind a computed value, a watch or a click is a search away. The hook side already exists (`memberSource`, `getMemberSource`, `openMemberSource`).

Roadmap feature id: `member-sources` (roadmap "Next: round 26", item 3; closes backlog #58). Dependencies: after `virtual-store-messaging-logs`; before `watch-nested-paths` (both change the Computed rows).

## What Changes

- Each Computed row gets Open in Sources and Open in editor for its getter (a setter-only row opens the setter), on Aurelia 1 and 2.
- Definition › Watches becomes a list on Aurelia 2: one line per watch with its expression (or "function") and Open in Sources / Open in editor for its callback.
- A Template section event binding whose expression calls a view-model member (`click.trigger="save()"`) gets Open in Sources / Open in editor for that member; any other expression shows no button.
- The round 25 QA gap: an e2e for Computed rows under the property filter (matched by name only).

## v1 behaviour

Computed rows and event bindings work on Aurelia 1 (`@computedFrom` getters, `click.delegate`/`trigger`). Aurelia 1 has no `@watch`; Watches stays "–".

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: ADDED "Watches list in Definition", "Computed rows open their source", "Watch callbacks open their source" and "Event bindings open the called member".

## Impact

`src/hook/reactivity.ts` (`memberSource` setter fallback, new `watchSource`), `src/hook/install.ts` (`getWatchSource`), `src/hook/definition.ts` (watch list), `src/hook/template-snapshot.ts` (called member of an event binding), `src/shared/types.ts` (`DefinitionInfo.watches`, template binding field), `src/sidebar/sidebar-debug-host.ts` (`openWatchSource`, editor targets), `src/sidebar/editor-open.ts` (`member` and `watch` targets), `src/sidebar/components/inspector-view.ts|html`; unit tests; e2e on both fixtures; user guide and Antora `components.adoc`. No permission, dependency or pre-hook byte.
