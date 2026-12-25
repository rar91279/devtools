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

## Result
The output of the failed run (round 94 QA, SLOW=4, three workers) says: expected "Selected user-card again after the page reloaded.", received "Selected **app** again after the page reloaded.". So the tab looked for `app` from the start: the remembered path was wrong before the restore began.

| Cause | Unit test at HEAD | Fits the failed run |
|---|---|---|
| Page slower than 5 s | fails: nothing is selected | no, nothing would be announced as selected |
| Report later than 5 s after the restore | fails: `app` is selected | no, "Selected user-card again…" would have come first |
| Remembered path older than the selection | fails: "Selected app again…" | yes, the same words |

**The defect.** `selectedPath` changed only with a tree row or a tree read. After a pick in Elements without a tree read it still named the row before. On Aurelia 1 this can happen without a pick by the user: `<body>` hosts `app`, and when the answer about `<body>` arrives between a row click and that click's own answer, and the tree is read in between, the path stays on `app` while `user-card` is selected.

**The fix.** `followShell()` remembers the path as a tree read does, but not while a restore runs.

**Not proven:** that the failed run took this way. The same words also come when DevTools reports `<body>` after the click and before the reload. Then `app` really is selected, and selecting it again is right.

**Left as they are:** the two suspected causes. Both are real limits, but the main spec asks for these 5 s and the failed run does not show them. They are on the watch list in the backlog.

## Noise review
Nothing to see.
