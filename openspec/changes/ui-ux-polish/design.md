## Context

Inputs: `qa-ui-51.md` (QA n) and `ux-51.md` (UX n) in the round 51 workflow folder; decisions per finding in `docs/team/backlog.md` "## Round 51", "UI and UX reports".

## Decisions

**D1 Snapshot types.** `getPropertySnapshot` builds its rows from `extractControllerInfo`, whose object rows already carry preview text. Passing that text through `serializePropertyValue` typed it `string`, so `refreshSelectedValues` (run when a surface is shown again) turned the row into quoted text. The snapshot now keeps the row's own `type`. Root cause fixed once in the hook; the shell code is unchanged.

**D2 One menu behaviour.** `menuKeydown` and `focusLeavesMenu` move out of `PropertyList` as exported functions; the row menu and the header menu both use them. Items hidden by the container query (`narrow-only`) are skipped through `checkVisibility()`.

**D3 Hand-over note.** Only results that are `ok` but do not start with "Opened " show, in a plain `.notice.nav-info` under the header, cleared after `NAV_INFO_MS = 6000` or by the next navigation notice. Only the inspector header and the template entry use it; the tabs keep the announcement (backlog).

**D4 Router origin.** The Router tab reads the page origin on attach and on each `onPageNavigated`; the new document may not answer an eval yet, so the read retries up to 10 times every 200 ms. A different origin clears selection, Navigate text, result, load and history and refreshes. Same origin keeps everything (page-load history rows stay useful).

**D5 CSS only where possible.** `vertical-align: middle` and `white-space: nowrap` on `.text-btn`, `vertical-align: middle` on `.icon-btn`; both 259.98 px header queries become 319.98 px; `.property-name` `flex: 0 0 auto; max-width: 60%`; `.tab-dot` absolute in the tab padding.

## Risks

- Below 320 px the Elements pane shows Elements, Sources and Editor in More actions; a pane between 260 and 320 px wide loses the visible words.
- The router origin read can miss a navigation whose document never answers within 2 s; the old state then stays until the next navigation.

## Results

- D1: unit test failed before (type `string` for an array row), passes after.
- D2: unit test (focus first item, ArrowDown, Escape not reaching `document`, focusout closes) and real-DevTools e2e on v2 (4192) and v1 (4175): failed on the old build at the focus step, passes after; the Console drawer stays closed after Escape.
- D3: unit test (note shows, clears after 6 s, no note for "Opened …"); e2e assertion in `open-in-editor-devtools` (the note equals the live region text).
- D4: unit test incl. a first failed read; real-DevTools e2e (v2 4192 to v1 4175 in the same tab) failed before (Navigate kept `/users/2`), passes after. The first e2e run showed the eval right after navigation answers nothing, hence the retry.
- D5 and wording: targeted unit specs and e2e (toolbar consistency, plugins, sources pane, messaging, resources, memory creations, long logs, aurelia1 inspector, panel sidebar at 200 px) pass. Screenshots regenerated where the look changed.
