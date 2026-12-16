## Context

Code read on HEAD `e8fb83b0` (contracts: `docs/team/architecture.md` section 4, pull through `inspectedWindow.eval` on `__AURELIA_DEVTOOLS_GLOBAL_HOOK__`; no `types.ts` addition expected):

- `ServicesTab.syncVisibility()` (on attach, panel shown, tab active): takes `shell.pendingContainer`, runs `refresh()` (`loadContainers` then `loadRegistrations`), then `showRegistration` or `showContainer` for a pending target, and starts the 2 s poll.
- `loadContainers()` replaces `containers` with the `listContainers` answer and `reconcileContainer` picks the selection (root when none). An error shows the zone alert; an empty array is taken as the truth.
- `showContainer`/`showRegistration` read the containers again only when the target id is not in the list.
- `poll()` reads only `loadRegistrations()` for the selected container; with no selected container it does nothing.
- `scheduleTreeRefresh()` reruns `refresh()` on `tree-changed`, at most once per 250 ms, only while visible.
- The header ("<label> · <n> services") comes from the selected container and its registrations; the tree is `tree-view` bound to the nodes built from `containers` (virtual only from `VIRTUAL_MIN_ROWS`, so not for a handful of containers).

Two symptoms: D1 " · 0 services" (no selected container: `containers` empty) and J "service-scope · 13 services" with an empty tree (a selected container, so `containers` was not empty at some point, but no rows drawn).

## Decisions

**D1 Measure first (task 1).** A spec `e2e/tests/services-first-visit-devtools.spec.ts` on the built extension (spare port from the e2e server isolation, never 4173, 4180, 4181, 5173, 4190, 4191), looped with `SERVICES_LOOP=<n>`:
- (a) page load, open DevTools, show the Aurelia panel, open Services at once (no wait for detection);
- (b) page load, open DevTools, Components, select `service-scope`, Show in Services as soon as the row exists;
- (c) as (a) and (b) with the page reloaded while DevTools is open.
Per run, record from the panel (through the existing panel bridge, no product logging): each `listContainers` answer (count, time after the tab attached), `containers.length`, `selectedContainerId`, the number of tree rows in the DOM, the header text, and whether a `tree-changed` arrived after the first read. Run at least 50 of each scenario on the v2 fixture and 20 on the v1 fixture, plus 20 of (b) at 4x CPU throttling. Record the miss rates and the state of each miss in Results.

**D2 Decide by the cause (task 1.2).** Written into Results before any product edit:
- Empty list (D1 shape; built in any case, because the symptom is certain even if the loop does not reproduce it; Results records whether the hook answered `[]` with no `tree-changed` after, or something else): the poll reads the containers too while `containers` is empty (`poll` calls `refresh()` instead of `loadRegistrations()` in that state). Cost: one `listContainers` eval per 2 s only while the list is empty and the tab visible; none once filled.
- Filled list, empty tree (J shape): find where the rows get lost (a race between `showContainer`'s `reveal` and the first `nodesChanged`, the tree attached while hidden, or a stale reply overwriting a newer one in `loadContainers`) and fix that one place; for a stale reply, drop answers older than the latest request with a counter, as `loadRegistrations` already does with its id check.
- J not reproduced in the loop: no change for J; the loop spec stays as a watch and the backlog row for J stays open with the counts.

**D3 No new timers.** The fix reuses the poll and the `tree-changed` path; no retry loop, no delay before the first read.

## Risks

- A low miss rate (2 in 90) needs many runs; the loop runs in the background on spare ports and does not block other tasks.
- An extra read while empty must stop once the list fills, or the idle cost grows; the unit test "Hidden tab is idle" and a new "Poll reads containers only while empty" check this.

## Results

### D1 measurement (task 1)

Spec `e2e/tests/services-first-visit-devtools.spec.ts` on the built extension (HEAD `20e1b22c`, fixtures on 4192 and 4175), each run a fresh Chrome profile with real DevTools; a sample is taken 3 s after Services opens. Scenario (c) gives three samples per run: (a) or the first open, then "c-a" (page reloaded with Services shown) and "c-b" (reloaded again, Components › `service-scope` › Show in Services at once).

| Fixture | Scenario | Runs | Samples | Misses |
|---|---|---|---|---|
| v2 | (a) open Services at once | 50 | 50 | 0 |
| v2 | (b) Show in Services at once | 50 | 50 | 0 |
| v2 | (c) with reloads | 50 | 150 | 0 |
| v2, 4x CPU | (b) | 20 | 20 | 0 |
| v1 | (a) | 20 | 20 | 0 |
| v1 | (b) | 20 | 20 | 0 |
| v1 | (c) | 20 | 60 | 1 |

The one miss (v1, c-b, run 2) is not D1 nor J: 4 containers, 4 tree rows, header "Root container · 10 services shown, 44 hidden by the filters", no `listContainers` call after the reloads. Show in Services was clicked on the Components row of the page before the reload, so the container lookup of that old component failed and Services never got a target; Services itself was correct. No sample had an empty `listContainers` answer (D1) or a filled list with no rows (J).

### Decision (task 1.2)

Neither symptom reproduced in 370 samples, so the measurement names no cause. D2 branches taken: the empty-list branch is built anyway as the design says (`ServicesTab.poll` calls `refresh()` while `containers` is empty, `loadRegistrations()` otherwise); J gets no change, the loop spec stays as a watch (`SERVICES_LOOP=<n>`, default one run per scenario as a regular test) and the backlog row for J stays open with these counts.

### Check (task 3)

The same loop on the build with the fix (`8b049b9d`): v2 (a) 0 of 50, (b) 0 of 50, (c) 0 of 150, (b) at 4x CPU 0 of 20; v1 (a) 0 of 20, (b) 0 of 20, (c) 1 of 60, again the Components row from before the reload (run 19). The spec now clicks Show in Services again, up to three times, when the Services tab does not open within 2 s, as a user would; v1 (c) then gave 0 of 60. Targeted e2e: `services-first-visit-devtools` (one run per scenario, both fixtures), `services` and `services-edit-devtools`: 30 passed. Unit: `tests/services-tab.spec.ts` 57 passed.
