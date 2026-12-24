## Context
After a new document the Components tab looks for the same path of names for 5 s (`RESTORE_MS`), and for another 5 s after that ignores what Elements reports (`keptUntil`), because DevTools picks an element of the new document by itself (round 94, D5).

## Verify first
Two causes fit, both only read in code:
- **The page is slower than 5 s.** `restoreTimer` starts with the navigation, not with the first tree. When the first tree with the path comes later, `finishRestore()` has already given up and set the selection to null.
- **A report later than 5 s** after the restore, when `keptUntil` has passed.
Write one unit test for each with fake timers; then look which one matches the failed run (`qa94`: "probably a late report from Elements; not proven").

## Decisions
- If the first cause holds: the 5 s run from the first tree of the new document, not from the navigation, as they already do while a startup is measured (there without a limit). A user's own selection ends the restore as today.
- If the second holds: the guard ends with the first report that follows the restore, or after 5 s, whichever is later.
- If neither can be shown: change nothing, write down what was ruled out, and leave it on the watch list. No longer timeout as a guess. The spec delta describes the first cause; adapt it to the one that is proven.

## Noise review
Nothing to see.
