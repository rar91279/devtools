## Why

Manual walkthrough of 2026-12-16 in branded Chrome (`docs/team/backlog.md` "Manual walkthrough 2026-12-16"); user decision, verbatim: "plan findings A-I in next round". Roadmap "Next: round 55", order 2. This change covers the Services findings E and I.

- **E.** Resources › "Show in Services" on a resource registered locally (v2 `local-tag` under `service-scope`) opens Services at the right container but selects nothing; the header says "12 hidden by the filters". Reading the code: Resources calls `showContainer` / `showContainerLookup`, never `showRegistration`; and Services never lists a row of origin `resource` (`matches()` in `services-tab.ts`: "Resource registrations are listed in the Resources tab, so Services has no category for them"), so no chip could show it. The header's hidden count still counts those resource rows as "hidden by the filters", which no filter can undo.
- **I.** With a text filter that matches nothing, `No services match "q".` and Clear filter sit at the very bottom of the list pane instead of under the header where the list would be; and the container tree counts ("service-scope 13 services") ignore the text filter except for the selected container (a `shortcut:` in `countFor`), although the spec "Text filter" already says the filter updates tree counts.

## What Changes

- **E.** Resources › Show in Services selects the resource's registration in its container: it goes through the same `showRegistration` path as the inspector's Show in Services. A target of origin `resource` (no chip) is shown pinned in the list and selected, with one line under the header: "<name> is a resource; shown because you came from Resources." The pin ends when another container is selected or the tab is left. The header no longer counts resource rows as hidden by the filters.
- **I.** The empty-filter message and its buttons sit right under the header, in place of the list. Every container row's count follows the text filter (with the categories), not only the selected one's: `listContainers` returns each container's own registration names per origin instead of only the counts, and the panel counts matches locally with the same matcher. Measured first (payload size).

## Capabilities

### Modified Capabilities
- `services-tab`: a pinned resource target, the hidden count without resources, the empty message under the header, tree counts that follow the text filter.
- `resources-tab`: Show in Services selects the resource's registration.

## Impact

- `src/panel/tabs/services-tab.ts|html`, `src/panel/tabs/resources-tab.ts`, `src/panel/panel-app.ts` (a lookup-based `showRegistration` entry for Resources), `src/hook/services.ts` and `src/shared/types.ts` (`ServiceContainerInfo.ownCount` replaced by `ownNames`), `src/sidebar/sidebar-debug-host.ts` only if the type move touches it.
- Unit tests `tests/services-tab.spec.ts`, `tests/hook-services.spec.ts`, `tests/sidebar-debug-host.spec.ts` (the `ownCount` fakes), the resources tab tests; e2e `resources-devtools.spec.ts` and `services.spec.ts`.
- No new dependency, permission or manifest change; the pre-hook is not touched; `e2e/fixtures/aurelia-app/package.json` is not touched.
