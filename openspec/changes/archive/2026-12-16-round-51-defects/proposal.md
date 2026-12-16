## Why

Round 51 QA did not pass (`qa51.txt`). Two defects are open, both new in round 51; they come first in round 52 (roadmap "Next: round 52", order 1). Feature ids: `per-origin-editor-root` (R51-1) and `ui-ux-polish` (R51-2), both archived on 2026-12-16; this change depends on nothing else.

- R51-1: after a page reload the open panel forgets the project root. `onInspectedPageNavigated` calls `refreshStars` (`src/sidebar/devtools-shell.ts:572-584`); its `location.href` read fails while the page is navigating, so `EditorOpener.setOrigin(null)` loads an empty root and `starsOrigin` becomes null. Nothing reads the origin again until a frame change. Open in editor then asks for the project folder although `au-devtools.editor-root.<origin>` is stored, and the Star button disappears. Failing e2e: `dev-server-editor-devtools.spec.ts` "user-card and app open their class files, also after a reload" (2/2).
- R51-2: at 200 px the Elements pane scrolls sideways by 8 px. `d539846b` gave `.property-name` `flex: 0 0 auto; max-width: 60%` (`src/sidebar/styles/property-rows.css:19-27`), so a long name keeps 106 of the row's 176 px and the value, copy and More actions buttons stick out. Failing e2e: `sidebar.spec.ts` "fits 200px without horizontal scroll".

QA also measured Record creations with 20 added users at +2.4 to +3.8 ms on Aurelia 2, above the "+2 ms" the developer wrote. Decision: not a defect (design D3).

## What Changes

- The shell reads the inspected origin again after a navigation until it answers (every 200 ms, up to 2 s, the Router tab's rule), and a failed read keeps the last known origin instead of clearing it. The project root and the stars survive a reload.
- Property names shrink when the row has no room left: the value takes only the space that is left and gives way first, then the name shrinks down to a small minimum. Names stay readable at normal widths (UX 16 keeps its result) and the 200 px pane does not scroll sideways.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `devtools-settings`: the origin-keyed root and stars survive a reload.
- `elements-sidebar`: long property names give way at 200 px.

## Impact

`src/sidebar/devtools-shell.ts`, `src/sidebar/styles/property-rows.css`; tests `tests/devtools-shell*.spec.ts`, the two failing e2e specs. No `types.ts` change, no dependency, permission or pre-hook byte. v1: same as v2 (the shell and the property rows are shared).
