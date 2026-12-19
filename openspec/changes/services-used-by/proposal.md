## Why

Two Services leftovers, built together as round 68 item 3:

- A container whose own registrations are all framework ones (a feature that registers only its own `IEventAggregator`) is missing from the Services tree, because `ownsRegistrations` in `src/hook/services.ts` needs an `app` row (backlog "Services review" row 2). Messaging already lists such a child aggregator, so the two tabs disagree.
- "Used by" in the registration detail (backlog "DI as a first-level citizen" row 2, design D4 of the archived `di-first-class`): which components declare the selected key or hold its instance. The inspector answers "what does this component use"; nothing answers "who uses this service". The user picked it for round 68 on 2026-12-19, after the 2026-12-19 WAIT.

Feature ids: `services-framework-containers` (Services review row 2), `services-used-by` (DI first-class row 2, D4; closes tab review 3.29 "Injected by"). Dependencies: `di-first-class`, `services-double-registrations` (archived; "Used by" sits after "Registered in").

## What Changes

- Hook (about 60 bytes): a container is listed when it owns an `app` registration or a framework registration made with a real resolver (`isResolver`), so a feature's own `Registration.singleton(IEventAggregator, …)` counts and Aurelia's per-component providers (`InstanceProvider` for `IController`, `INode`, `IHydrationContext`, render location, view factory, slots) do not.
- Hook (about 350 bytes): `getRegistrationConsumers(containerId, name)` walks the components of that container's app once and returns each component that declares the key (Aurelia 2 DI metadata cache or `inject`; Aurelia 1 `inject`) or holds the registration's existing instance in an own view-model field: `{ componentId, name, how: 'declared' | 'field', field? }`. It creates nothing.
- Panel: the Services registration detail gets a "Used by" section after "Registered in", read once when the registration is selected: each consumer is a link "Select <name> in Components" followed by "declared" or "field <name>"; none reads "No component uses it."

Aurelia 1: both. v1 child containers are listed by the same rule; v1 "Used by" reads `inject` and held fields.

## Capabilities

### Modified Capabilities
- `service-registry-inspection`: the container list rule.
- `di-introspection`: consumers of a registration.
- `services-tab`: the "Used by" section.

## Impact

- `src/hook/services.ts` (`ownsRegistrations`), `src/hook/di-snapshot.ts` or a sibling (`registrationConsumers`), `src/hook/install.ts` (one API entry), `src/shared/types.ts` (`RegistrationConsumer`), `src/sidebar/sidebar-debug-host.ts` (`getRegistrationConsumers`).
- `src/panel/tabs/services-tab.ts|html`.
- Fixtures: a feature component that registers only its own event aggregator on both fixtures if Verify first 1 finds none (rebuild the fixtures before e2e).
- Docs: `docs/user-guide.md` (Services), Antora `services.adoc`.
- Hook bytes: about 410 together (60 + 350); build bar 249,800 unchanged.
