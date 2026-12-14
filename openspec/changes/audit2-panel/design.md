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

Built on 78891f08.

- D1 (9c20d3b7): `isTyping` is exported from `src/shared/shortcuts.ts` and the shell drops its own copy. The inspector checks `isEditable(document.activeElement)` once at the top of its handler, which also covers Alt+Shift+O and Alt+L that checked it separately before.
- D2 (41938a72): as designed. The poll keeps going while Chrome still answers `measuring` and applies the first measured answer to every snapshot still measuring.
- D3 (3b397349): as designed.
- D4 (9884c743): as designed; `binding()` still calls `resultChanged()` without arguments, which keeps the error state.
- E2E (ae9c9baa): Option+U and Option+P typed into Find component in real DevTools, Aurelia 1 then Aurelia 2; failed on both fixtures against the build without D1.
- Docs and specs (70652e87): user guide, Antora Shortcuts, Memory and Plugins pages; deltas synced. No screenshot shows the changed behaviour, so none was regenerated.
- Tests: unit panel-app, inspector-view, shortcuts, sidebar-app, memory-tab, sidebar-debug-host, component-search, components-tab*, highlight-source, sources-app, plugin-content, plugins-tab all pass; e2e memory-devtools, panel-shortcuts-devtools, plugins-devtools, plugins, panel-components, components (44/44) and update-highlighting-devtools (6/6).
- Senior Engineer review: own read of the diff, no should-fix findings.
