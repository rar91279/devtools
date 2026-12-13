## Context

Audit file `audit-round-37.md` group B; HEAD `bcc0544f`. `components-tab.ts`: `selectedId` declared near line 256, written only near line 798 (row choice), read first in `selectedKey` (near line 623); `finishRestore` runs after a reload. `store-tab.ts`: `missing` near line 668, `trim()` near line 723. `sources-app.ts`: `componentId` set at lines 9 and 43-44 from the last selection.

## Goals / Non-Goals

**Goals:**
- Tree, breadcrumb and Select parent always name the component the inspector shows.
- "N actions not recorded" appears only when store indices skip.
- Store notes and the Sources pane hold nothing from an earlier page or trimmed records.

**Non-Goals:**
- Changing how selection is restored after reload when the component is found.

## Decisions

D1 (audit 2). Clear `selectedId` when the shell's selected key changes to a key that does not belong to it (Elements pick, custom-attribute row), and in `finishRestore` when nothing was found. `selectedKey` then falls back to the shell selection as it already does.

D2 (audit 8). `const missing = payload.index - last.index - 1;` (no `|| dropped`). In `trim()`, drop notes whose index is older than the first kept record's index.

D3 (audit 9). On navigation (the pane's existing navigated/reload signal from the debug host) set `componentId` to null so the pane shows its empty state until the next selection.

## Risks / Trade-offs

- D2: a real gap caused by stream drops still shows because store indices skip; only the cross-kind count goes.
- D3: after a reload the pane is empty until the user selects again, instead of guessing; correct over convenient.

## Results

- D1 (`5cdddb0c`): `selectedKey` returns the tree choice only while the shell key is still the one it had when the row was chosen (`choiceShellKey`); any other shell key wins, so an Elements pick or custom-attribute row replaces the choice even before the shell caught up with it. `finishRestore` clears `selectedId` when nothing was found. Two older reload tests asserted the stale `a4` and the detached notice after the restore gave up; they now assert no selection and no notice, and the "Restore gives up" scenario in `component-tree-ui` is modified to match.
- D2 (`262fabd8`): the missing count uses store indices only; `onActions` no longer takes `dropped`. `trim()` drops the leading notes before the first kept record, on the current page (`records[1]`, since `records[0]` is the kept initial state) and on a trimmed earlier page.
- D3 (`179de45d`): `SourcesApp.onInspectedPageNavigated` sets `componentId` to null and clears the selection. The devtools page already forgets its last selection on a new document, so nothing re-sends the old id.
- E2E (`003ecb8b`): new real-DevTools test in `keep-selection-devtools` (tree choice, then Elements pick of the second user-card), both fixtures; it fails on the old code (row 0 stays selected) and passes now.
- D1 review (`e3f4525f`, `616d4e85`): the `choiceShellKey` snapshot brought the tree choice back when the shell returned to the key it had before the choice (pick A, tree B, pick A again). `PanelApp.onElementPicked` now calls `ComponentsTab.followShell()`, which drops the tree choice on every shell pick, including the shell following the tree row. `PanelApp.onInspectedPageNavigated` clears the shell selection like the Sources pane, so after a reload the shell holds no old-page id and a restore that finds nothing shows no selection; a fresh Elements pick or the restore's own `selectComponentByKey` fills it again. New real-DevTools test (pick, tree choice, pick body, pick the first card again) fails on the old build and passes on both fixtures.
- No screenshot changed: no layout or text in the UI changed.
