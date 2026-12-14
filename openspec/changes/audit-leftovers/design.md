## Context

Code read on 2026-12-14 at `fe157ce1`:
- `src/devtools/devtools.ts`: `chrome.runtime.onConnect.addListener(() => { installHooksIfAllowed(); })`. The only ports opened toward extension pages are the content script's `content-connection` (all frames, every tab) and the devtools page's own `PORT_PREFIX + tabId` port to the service worker. Every other listener in the file already filters on `chrome.devtools.inspectedWindow.tabId` (`sender.tab.id`, `message.tabId`).
- `src/panel/tabs/components-tab.ts`: `parents` is rebuilt per snapshot; `knownParents` is only added to. It is read by `trackStale` and `isStale` (was the selected id ever seen) and by `selectParent` (walk up to the nearest ancestor still present). Only the selected id's chain is ever read.
- `src/hook/message-log.ts`: `stats` is a `Map<string, { published, lastT }>` keyed `<app>:<container>:<group>:<name>`, set on every publish, read by `statsFor` (Subscribers view badges), not touched by `clear()`.
- `src/hook/timeline.ts`: `rows: TimelineRow[]`; `push` appends and `trim` shifts; `get(sinceSeq)` filters; `recordWarning` raises `count`, gives the row a new `seq` and `t`, then `indexOf` + `splice` + `push`. The panel removes the old row and shows the repeated one on top (`timeline-tab.ts` `removeRepeats`), so the hook order must keep "repeated row is newest".
- The hook's own `knownParents` (`src/hook/install.ts`) is a `WeakMap` and is not part of this finding.

## Goals / Non-Goals

**Goals:** no cross-tab hook re-install; both maps bounded; constant-time warning repeats and trims; no visible change except that Clear in Messaging also resets the "N published" badges.

**Non-Goals:** the hook's `WeakMap` of parents; the Timeline row shape or the stream format; a new UI text.

## Decisions

D1. `onConnect` filters on `port.sender?.tab?.id === chrome.devtools.inspectedWindow.tabId`; other ports are ignored (not disconnected: the service worker may still use them). The frame of the port is not checked: an iframe of the inspected tab that loads a new document is exactly the case the re-install exists for.

D2. `knownParents` is rebuilt in `applySnapshot` as the new `parents` plus the previous chain of the selected id (walk `knownParents` from the selected id while the parent is not in the new tree, at most 256 steps against cycles). A new `Map` is assigned, so the `isStale` getter is notified. On `onPageNavigated` it becomes an empty `Map` before the restore starts. Rejected: an LRU cap, because a fixed size either drops the selected chain or still holds thousands of dead ids.

D3. `clear()` also empties `stats`. Each publish does `stats.delete(key)` then `stats.set(key, …)`, so the map's insertion order is publish recency; when the size passes `STATS_CAP = 1000`, the first key is deleted. 1000 is far above any fixture (v2 fixture: under 30 names) and bounds a page that publishes on generated names. The Published badge text changes to "since the panel opened or the log was cleared".

D4. `rows` becomes `Map<string, TimelineRow>` keyed by row id. `push` sets, `trim` deletes `rows.keys().next().value` while `rows.size > bufferSize` (and deletes its `targets` entry), a repeat does `rows.delete(id)` then `rows.set(id, row)`, `get` filters `rows.values()`, `clear` assigns a new `Map`. A warning row that the trim drops is also removed from `warnings`, so the next repeat makes a new row instead of raising the count of a row nobody can see (today the `at >= 0` check re-adds it at the end with its old count; the new behaviour starts again at 1). Rejected: updating the count in place without moving the row, because the panel and the spec show the repeated warning as the newest row.

## Risks / Trade-offs

- D3 changes what Clear does in Messaging (badges reset); it matches the user's expectation of Clear and the audit.
- D4 touches every Timeline row write. A `Map` set costs about as much as an array push; QA measures Timeline recording cost (`HOOK_MEASURE=1`) against `fe157ce1`.
- D2 runs one extra walk per snapshot, bounded by the tree depth.

## Results

Built 2026-12-14:
- `1a3761f7` D1: `tests/devtools-panel.spec.ts` "re-checks the hook only for a port from the inspected tab".
- `41ed6f0f` D2: `tests/components-tab.spec.ts` "keeps known parents only for the current tree and the selected chain", "forgets every known parent on navigation".
- `48773b88` D3: `tests/hook-message-log.spec.ts` "caps publish stats at 1000 names, least recently published first, and clears them".
- `1b1b4887` D4: `tests/hook-warnings.spec.ts` "moves a repeat in a full 5000-row buffer to the end without scanning the buffer" (spies on `Array.prototype.indexOf`/`splice`), "starts a trimmed warning again at count 1" (buffer 50, the smallest the clamp allows; the spec scenario said 3).
- The Published badge tooltip reads "N published since the panel opened or the log was cleared"; guide, Antora Messaging page and `openspec/specs` synced. E2E `messaging-devtools` "Subscribers counts publishes" now also checks that Clear resets the badge.
- Tests: the touched unit files pass; e2e `aurelia1-devtools` "Warn twice" x3, `timeline.spec.ts` 17/17, `messaging-devtools` "Subscribers counts" 1/1, `navigation-recovery-devtools`, `detection-states-devtools`, `detection`, `panel-components`, `panel-components-live` 42/42.
- Review (self, as Senior Engineer): no should-fix finding.
- `dist/build/prehook.js` 3753 bytes (unchanged); `dist/build/hook.js` 236,059 bytes (bar 249,800). Recording cost is measured by QA (`HOOK_MEASURE=1`).
