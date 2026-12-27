## Context

The acceptance criteria 1 to 11 of `watch-service-values` in `docs/team/round-99-assessment.md` apply, except where the decisions of the user differ (fields that are not observed: R99/21). Only observed fields in this change.

Contracts: `architecture.md` section 4. New in `types.ts`: a watch target for a service: container id and service name.

## Verify first

1. Two components that watch the same service value make two listeners and two lines today. Failing test.
2. An edit of a nested component value pauses in our own code today (`property-path.ts:83`). Failing test.
3. Measure after the restructuring, before anything is added.
4. Who keeps the watched object alive: watches by object need a WeakMap or a clean end.
5. What an older panel sends: `setPropertyWatch(instanceId, prop, state)` must answer as before.

## Decisions

- A service is addressed as `service#<container>#<name>`, the text the hook uses for its debug ids already.
- Watches are one set of entries plus a map by holder and key. A row asks this map, so every row of the value shows the same badge and can end the watch.
- The line names the target whose row switched it on: `SessionStore.user: <old> → <new>`.
- A watch of a service ends when it is switched off, when the component that owns its container goes, when a parent on its path is replaced, or when DevTools closes. Selecting something else does not end it.
- No watch creates a service. Transient, factory and alias have no State and no watch.
- The Timeline row names the service and offers no component.
- Agents: a service id in the existing action if it costs nothing in hook-plugins.js (82 bytes free) and hook-agents.js (59). Otherwise written down as not offered.
- Dependency injection of a component stays as it is.

## Risks

- A listener that stays keeps a container alive. Test the count of listeners before and after.
- The log line holds the real value also with Hide values on, as for components. Announcements name the field, never its value.
- If the bar is reached, the Timeline row gives way first, then agents.
