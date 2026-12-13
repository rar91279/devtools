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

(filled during the build)
