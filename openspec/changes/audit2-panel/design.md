## Context

Audit file `audit-round-39.md`, change `audit2-panel`; HEAD `f2d320f2`. `devtools-shell.ts` near 169-174 (Alt+P/H/U); `inspector-view.ts` near 446-456 (Alt+E/O/S; `isEditable` at 111); `src/shared/shortcuts.ts` has `isTyping` (not exported today). `memory-tab.ts`: `takeSnapshot` near 190-202, `clear` near 210, `startPolling` / `pollPageMemory` / `stopPolling` near 222-244. `sidebar-debug-host.ts`: `selectComponentByKey` near 999-1033. `plugin-content.ts`: `actionError`, `resultChanged` near 18-30. Re-grep before editing.

## Goals / Non-Goals

**Goals:**
- A typed character always reaches the field.
- Every snapshot ends with its page memory.
- The inspector shows the last chosen row.

**Non-Goals:**
- Changing which keys the shortcuts use.

## Decisions

D1 (audit 6). Export `isTyping(target)` from `src/shared/shortcuts.ts`. The shell's Alt branch returns early when `isTyping(event.target)`; the inspector's Alt+E/O/S branch returns early when `isEditable(document.activeElement)`, as Alt+O already does. Returning early also skips `preventDefault`, so the character is typed.

D2 (audit 9). One poll for all snapshots: `pollPageMemory` applies each answer to every snapshot whose `pageMemory.state` is still `measuring` and stops when none is. `startPolling` no longer stops an earlier poll; it starts one only when none runs. Clear is disabled while a snapshot is being taken (`taking`), and `clear` stops the poll.

D3 (audit 12). `selectComponentByKey` takes a sequence number (`++selectSeq`) and the answer callback returns when a later call has started. `initialSelectionTimer` handling stays.

D4 (audit 18). `resultChanged(newResult, oldResult)` clears `actionError` when `newResult?.id !== oldResult?.id`. A refresh of the same result (after `run()`, which refreshes in `finally`) keeps the error.

## Risks / Trade-offs

- D2: one shared poll ends when the last snapshot finishes measuring; Chrome's measurement is page-wide, so one answer is right for all.
- D3: an answer for the current key always applies, even if slow.

## Results

(Filled in when built.)
