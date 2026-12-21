## Context

Read on HEAD `bd8eff84`.

- `src/hook/tree.ts`: `getComponentTreeV2()` walks every controller and returns the whole tree; the panel reads it in one eval and keeps it in step with `tree-changed` diffs.
- `e2e/fixtures/aurelia-app` and `aurelia1-app` render `?many=<n>` `many-item` rows (each with an `if`) and a `last-item`.
- `e2e/tests/hook-size.spec.ts` "measure tree read and inspectAurelia with a view-model on 1000 components" (HOOK_MEASURE only) times seven `getComponentTreeV2()` calls; no size, no panel time; no numbers recorded in the roadmap.
- Panel: `tree-virtualisation-devtools` covers rendering only the rows in view.

## Verify first

1. Developer: an opt-in unit bench (`TREE_BENCH=1 bun test tests/hook-tree-bench.spec.ts`) mounts 1,000 and 5,000 `many-item`-like elements with `@aurelia/testing` `createFixture` under happy-dom, runs the hook's tree read seven times and prints the median time and `JSON.stringify` length. happy-dom is slower than Chrome, so a result under the bounds means Chrome is under them too.
2. Developer: `hook-size.spec.ts` gains the same at `?many=5000` in Chrome (median of seven reads and the serialised length), and a CDP step that opens the Aurelia panel's Components tab on `?many=5000` and times until the first tree row shows (written, QA runs it).
3. Record both results in the commit body and `docs/team/backlog.md` "Round 79".

## Decisions

**D1 Spike only in this round.** No hook or panel change unless D2 says slow.

**D2 Bounds.** Slow when any of: hook read median over 100 ms; serialised tree over 2 MB; first rows over 1,000 ms after the Components tab opens (Chrome, QA). Under all three: write "G7 measured, not slow" with the numbers and stop. If the happy-dom bench is under all bounds, the Chrome step only confirms it.

**D3 If slow (sketch for the next round).** The read takes `depth` (default 3 levels below each app root) and the panel asks `getChildren(id)` when a row with unread children is expanded; search and Find read the whole tree once on first use (they need every name); `tree-changed` diffs for unread subtrees only mark the parent as having children. Both versions; Aurelia 1 walks view controllers the same way.

## Not done

- Building progressive loading in this round: it changes the tree contract and every tree consumer (search, Find, stars, badges, selection kept over reload) and needs QA's real-Chrome numbers first.
