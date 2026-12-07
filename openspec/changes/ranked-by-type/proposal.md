## Why

The most-upvoted Angular DevTools issue since 2023 (angular #50555, 28 👍) asks for the total time of all instances of a component in one run; users add instance times up by hand. React users waited about six years for a search in the Profiler (react #17037, #20085, #32995). Our Ranked view lists every instance separately (24 `user-card` rows) and has no filter. Critique complaints 4 and 5, proposal P4 of `docs/team/tool-critique-round-17.md`.

Roadmap feature id: `ranked-by-type` (roadmap "Next: round 17", item 3; architecture §23 R17-3).
Dependencies: none.

## What Changes

- Ranked gets a checkbox "Group by component" (remembered) that sums all instances of a component, with a Count column.
- Ranked gets a field "Filter components"; Ctrl/Cmd+F focuses it while Ranked is shown.
- A grouped row's details offer "Show instances".

Aurelia 1: works the same (the Profiler records Aurelia 1 components by name).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-tab-ui`: ADDED "Group by component", "Grouped row details", "Filter components".

## Impact

`src/shared/profile.ts` (`groupRanked` next to `rankActivity`), `src/panel/tabs/profiler-tab.ts|html|css`, `src/sidebar/preferences.ts` (`au-devtools.profiler.group`), unit tests `tests/profile.spec.ts` and the Profiler tab tests, `e2e/tests/reload-and-record-devtools.spec.ts` (Reload and profile needs real DevTools), the shortcut list (`src/shared/shortcuts.ts`, `shortcuts.adoc`). User guide "Profiler tab"; Antora `profiler.adoc`.
