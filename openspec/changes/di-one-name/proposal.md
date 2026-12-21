## Why

User decision 2026-12-21 ("one name per injected service"). When a view-model field holds an instance that several keys of one container give (an alias such as `IHttpClient` -> `HttpClient` plus the class itself), the inspector's Dependency injection row reads "IHttpClient, HttpClient". The row should name what the code asked for, once.

## What Changes

- A held-service row (`mergeInjected` in `src/sidebar/components/inspector-view.ts`, today `name: held.keys.join(', ')`) shows ONE name: the key that points at the class (the alias the code resolves, such as `IHttpClient`).
- The other keys go into the row's tooltip as "a.k.a. HttpClient" (exactly "a.k.a.", comma-separated when there are several; tooltip only, never on the row).
- Show in Services (row link and its title "Show <name> in Services") uses the shown name as the registration key.
- The same component renders the Elements pane and the Sources pane, so all three surfaces change together.

## Capabilities

### New Capabilities
(none)

### Modified Capabilities
- `component-inspector`: one name per injected service, other keys in the tooltip.

## Impact

`src/sidebar/components/inspector-view.ts` (`mergeInjected`, `describeInjected` title), `tests/inspector-view.spec.ts`, an e2e case in `e2e/tests/services.spec.ts` (written, not run by the developer), `docs/user-guide.md` and `docs/antora/modules/ROOT/pages/components.adoc` (Dependency injection sentence). Panel only: 0 hook bytes. Aurelia 1 and 2 alike (Aurelia 1 has `Registration.alias` too).

UX noise check (UX expert, 2026-12-21): the change removes text from the row; the only addition is a tooltip line, no new visible text.
