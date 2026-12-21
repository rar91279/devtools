## Why

Round 79 item 0, the carry-over of the round 78 QA report (`docs/team/roadmap.md`, round 78 status): one small open defect (D1) and the ponytail review's two should-fix findings and one nit.

- D1: the sources-sidebar requirement says every Sources pane note title ends with "Read only: edit values in the Aurelia panel or the Elements pane.", but the "Last selected" title ends "Read only: edit values there." (the requirement's own Titles scenario already expects that text).
- Review 1: closing DevTools stops the Profiler through `profiler.drop()`, which skips the agent claim, so the agent's later `aurelia_profiler stop` can end a recording the user started in the panel after reopening DevTools.
- Review 2: with the Timeline tab on screen, an agent's `aurelia_timeline stop` leaves Record pressed until the user switches tabs.
- Review 4: `hideText` masks only the `key: value` / `key=value` form; the limit gets a `shortcut:` comment.

## What Changes

- D1: the requirement sentence changes, not the code: the note's title ends with a read-only sentence that says where to edit values (the "Last selected" title already names the Aurelia panel and the Elements pane in its first sentence, so "there" is clear and shorter).
- Review 1: any start or stop that is not the agent's own ends the agent's Profiler claim, including the stop when DevTools closes.
- Review 2: while the Timeline tab is shown and recording, the panel re-reads the recording state when no row came for a while, so an agent's stop shows within about two seconds.
- Review 4: one `shortcut:` comment on `hideText`.
- Not done: review 3 (`aurelia_issues` copies the Timeline buffer to find warnings): it runs only when an agent asks, costs a few milliseconds at the 500-row cap, and a layer filter in the hook read would cost hook bytes on every page.

## Capabilities

### New Capabilities
(none)

### Modified Capabilities
- `sources-sidebar`: the read-only note title sentence.
- `agent-tools`: a DevTools close ends the agent's Profiler claim.
- `timeline-tab-ui`: the shown tab follows a stop it did not make.

## Impact

`src/hook/agent-tools.ts` and/or `src/hook/install.ts` (claim), `src/panel/tabs/timeline-tab.ts` (follow), `openspec/specs/sources-sidebar/spec.md` through this delta; unit `tests/hook-agent-tools.spec.ts`, `tests/timeline-tab.spec.ts`. `build/hook.js` about +30. No UI text added (UX noise check: none needed).
