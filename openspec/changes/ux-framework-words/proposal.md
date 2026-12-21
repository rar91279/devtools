## Why

Round 81, consistency rule 1.13 (framework-accurate words) from `docs/team/tab-review-2026-12-21.md`, authorized by the user 2026-12-21, with the user decision Q5 (2026-12-21): Lifetime becomes Registration, and the Timeline "Event" becomes "DOM event".

## What Changes

- Inspector: a template controller (`if`, `repeat`, `promise`, ...) is called "template controller", not "custom element" (`kindLabel`, 2.2).
- Services: the column and detail label "Lifetime" becomes "Registration" (3.18); the column id `lifetime` stays so saved column widths and hidden columns survive. Used by: "declared" becomes "in inject" (3.17).
- Timeline (3.28, Q5): the row type and type chip "Event" become "DOM event" and the layer chip "Events" becomes "DOM events", its title naming the `@watch` changes it also records; the detail section "Event" becomes "Details" (region "Event detail" becomes "Details"); the title column header "Event" becomes "Name" (ASK USER, default).
- Profiler on Aurelia 1: the bind-to-attached spans read "attach" and unbind spans "detach", so they are not confused with the router's `activate()` (3.34); panel-side relabel by app version.
- Inspector binding labels: "prop", "attr", "${}", "fn" become "property", "attribute", "text", "method" (3.10; the "×2" part is in `ux-empty-and-counts`).

## Capabilities

### New Capabilities
(none)

### Modified Capabilities
- `devtools-panel`: framework words.
- `component-inspector`, `services-tab`, `table-columns`, `timeline-tab-ui`, `timeline-recording`, `profiler-tab-ui`: the requirements named in task 2.1 change to match.

## Impact

Panel only: `inspector-view.ts`, `src/sidebar/format.ts`, `services-tab.*`, `timeline-tab.*`, `src/shared/profile.ts` or `profiler-tab.ts`; unit specs; many e2e texts and selectors (`Lifetime`, `Event`, `Event detail`); `docs/user-guide.md`, Antora pages (`services.adoc`, `timeline.adoc`, `profiler.adoc`, `components.adoc`). Saved Timeline files keep their row data (`layer: 'events'`); only display words change. 0 hook bytes unless Verify first 3 says otherwise (then at most +40). Aurelia 1 and 2 alike except the attach/detach words (Aurelia 1 only; Aurelia 2 keeps "activate" and "deactivate", which are its lifecycle words).
