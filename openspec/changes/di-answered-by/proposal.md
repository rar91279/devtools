## Why

The Dependency injection section lists what a component injects, but not where each dependency comes from: the component's own container, a parent component's or the root; as which kind of registration; and whether a nearer registration hides a farther one. When a component gets "the wrong instance", that is the first question, and today the user has to walk the Services tab container by container.

Roadmap feature id: `di-answered-by` (roadmap "Next: round 28", item 2; backlog #60). Dependencies: none.

## What Changes

- Each Injected row gets one short line: "from <owner> · <lifetime>" (owner as a select link, **Root** for the root), "also registered in <owner> (not used)" for farther own registrations, "not registered: Aurelia registers a class in the root container on first use" or "not registered", or what a resolver key does ("a new instance for this component").
- Read from resolver maps only; never `container.get`.
- Aurelia 1 and 2, panel and Elements pane.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `di-introspection`: ADDED "Which container answers each dependency".
- `component-inspector`: ADDED "Answered-by line on injected rows".

## Impact

`src/hook/di-snapshot.ts` (`findProvidingContainer`, `v1Dependency`, `extractEnhancedDependencies`), `src/hook/services.ts` (`lifetimeOf` exported), `src/shared/types.ts` (`EnhancedDependencyInfo`), `src/sidebar/components/inspector-view.html|ts`, DI styles, unit and e2e specs, guide DI row, Antora `components.adoc`. No permission, dependency or pre-hook byte.
