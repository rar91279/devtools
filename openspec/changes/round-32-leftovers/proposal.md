## Why

The round 32 QA did not pass on two defects. Check for leaks reported "3 removed components are still in memory" once under full-suite load for a route component that was inspected and had a value expanded on Aurelia 2, and passed in isolation. The Store picker falls back to the default store after a reload in about one run in four, so the kept rows of the chosen store are hidden. A third point, navigation-recovery "Select parent in the Elements pane", failed once in the full suite and is a watch.

Roadmap feature id: `round-32-leftovers` (roadmap "Next: round 33", item 0). Dependencies: none; it goes first, and its leak diagnosis tells `force-branches` whether a forced, removed controller needs more than the round 32 guard.

## What Changes

- (a) Reproduce the false leak report under 4x CPU throttling and name its holder from a heap snapshot, then fix by the finding: a stored or expanded value of a removed component re-created during the second trip answers "value gone"; the Elements selection is a reason, not a leak; another hook or panel holder goes through the guarded lookup or a `WeakRef`; or, with no retainer path (Chrome frees the component only in a memory-reducing collection), the e2e presses **Start again** once as the guide advises and the guide's limit names both versions.
- (b) After a reload the Store picker shows the default store until the chosen store appears, asking again during the navigation retries, and keeps the chosen store; it falls back for good only when the retries run out.
- (c) Watch only: navigation-recovery "Select parent in the Elements pane" stays in the round 33 full suite; a second failure makes it a round 34 item 0 fix.
- (d) and (e) are done before the round: the duplicated `console-formatters/design.md` text was repaired in `5c851938` and the four round 32 changes were archived (`40aa5f51` to `5abe7762`).

Aurelia 1: the leak specs run on the v1 fixture three times; the Store fix is shared panel code and the Aurelia 1 Store e2e runs once.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `store-tab`: MODIFIED "Store picker across a reload" (the chosen store is kept while the page registers it).
- `leak-check`: ADDED "Values of removed components stay dropped during the check" (finding (i), the expected one); replaced by the finding's own requirement before the item's last commit if the diagnosis names (ii), (iii) or (iv).

## Impact

`src/panel/tabs/store-tab.ts` (`refresh`), `tests/store-tab*.spec.ts`, `e2e/tests/store-keep-devtools.spec.ts`; by the finding `src/hook/debug-values.ts` (`expandId`, `readRoot`), `src/hook/install.ts`, `src/hook/leaks.ts`, `src/sidebar/sidebar-debug-host.ts`, `tests/hook-leaks.spec.ts`, `tests/hook-weakref-sites.spec.ts`, `e2e/tests/leak-check-devtools.spec.ts`, `docs/user-guide.md` (Memory, Known limitations), `docs/antora/modules/ROOT/pages/memory.adoc` and `troubleshooting.adoc`. No permission, dependency, UI control or pre-hook byte. The CPU throttling and heap snapshot are test-only CDP calls from the e2e's own connection; the product still uses no `chrome.debugger`.
