## Why

User decisions of 2026-12-20 (round 75 item 1): U6 yes, and the guide sentence yes.

- U6: the i18n Keys and Missing tables put their Columns button inside the Key header cell (`i18n-tab.html:45,129`, `i18n-tab.css:106-111` makes it `position: static; display: inline-flex`). Round 73 moved the Memory tab's button to the right end of its header row (a zero-height `caption` as wide as the table holds the `column-menu`, `memory-tab.html:30`, `memory-tab.css:43-50`). The two i18n tables now match Memory and the other lists.
- Guide sentence: agents that drive Chrome through chrome-devtools-mcp can read the Aurelia Performance track with `performance_analyze_custom_track` (checked 2026-12-20 in chrome-devtools-mcp `docs/tool-reference.md` on `main`: parameters `pageId`, `trackName`, optional `trackGroup`, `min`, `max`, `pageIdx`, `pageSize`; it works on the custom tracks listed under "# Custom tracks" in the trace summary; no category flag). The hook writes the track with `trackGroup: 'Aurelia'` and the track names Events, Components, Router, Store, Messages and Requests (`src/hook/performance-track.ts:1,37`). The user guide and Antora say so in one sentence each.

Feature id: round 75 item 1 (U6 and the guide sentence). Dependencies: none.

Aurelia 1: the i18n tab is the same on both versions, so the place changes on both; the Performance track exists on both.

## What Changes

- The Keys and Missing tables' `column-menu` moves out of the Key `th` into a zero-height table caption (the Missing table already has an `sr-only` caption; the Keys table gets one), so it lands at the right end of the header row, as in Memory. The Key column handle keeps working; the last shown column leaves room for the button.
- `docs/user-guide.md` "Agent tools (experimental)" and Antora `agent-tools` get one sentence: with Show Aurelia in the Performance panel on, an agent records a trace (`performance_start_trace`, `performance_stop_trace`) and reads a track with `performance_analyze_custom_track` (`trackGroup` "Aurelia", `trackName` for example "Components").

## Capabilities

### Modified Capabilities
- `i18n-tab`: Columns button at the end of the header row.

## Impact

`src/panel/tabs/i18n-tab.html|css`; unit `tests/i18n-tab.spec.ts`; e2e place check (written, QA runs) next to the i18n block in `e2e/tests/table-columns-devtools.spec.ts`; `docs/user-guide.md`, Antora `i18n` (Columns button place) and `agent-tools`. No hook bytes, dependency, permission or manifest change.
