## Context

`onPageNavigated((frameOnly) => { if (frameOnly) return; … })` in `components-tab.ts` leaves the selection alone. `startRestore`, `selectionPath` and `matchPath` do the work for the page. `SidebarDebugHost.onNavigated` calls `endPicking()` and `onPickerInterrupted()`; `checkFrameDocument` does not.

Contracts: `architecture.md` section 4. Nothing new in `types.ts`.

## Verify first

1. Reproduce both in a unit test: the id stays, the picker stays.
2. The path of a component in a frame: look only among the rows of that frame, never in the top page.
3. A selection in the top page, or in another frame, must not change when a frame reloads. The rest of the tree must stay open as it is.
4. The time: a late app is waited for up to 10 s (`awaitsFrameApp`, 20 times 500 ms), the restore runs 5 s. The 5 s start when the frame has its app again.
5. A frame that counts as gone ends the restore, and only the sentence for a gone frame is said.
6. A click on a row of the old tree before the new one came: `restoreClicked` does it for a page.
7. That a measured startup does not begin or end through this.

## Decisions

- One restore for page and frame: the frame is one more argument, not a second way.
- The words stay: "Selected <name> again after the page reloaded." and "<name> is not on the reloaded page. …". For the frame they are true enough, and a second set of words is one more thing to read.
- When nothing of the path is left in the frame, the first component of the frame is not taken instead: the note and the shell's selection follow the rule for a page.

## Risks

- Two restores at once, page and frame: the later one of the page wins and ends the other.
