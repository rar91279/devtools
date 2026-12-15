## Context

The test (`e2e/tests/resources-devtools.spec.ts`, about line 114) opens the v2 production fixture on 4174 (`p.home-page` visible), shows the Aurelia panel, sets `activeTab = 'resources'` on the panel view-model and polls 10 s for a tree item whose `aria-label` starts with `local-tag,`. `local-tag` is registered in `service-scope`'s `dependencies`, so it lives in that component's container, not the root. The sibling test "Used in on a value converter … local-tag is local to service-scope" opens the tab waiting for `probeLocale,` and then expects the `local-tag, local to service-scope, 1 rendered` label; it did not fail. In the failing run the 10 s poll ended with no `local-tag` item; which items were listed was not recorded.

## Decisions

### D1 Reproduce before changing anything

Add the diagnostic (proposal) so a timeout prints a `RESOURCES-WATCH …` line, then run the single test 30 times (`--repeat-each 30`, headless, `trace: 'retain-on-failure'`) on the isolated servers (4192, 4174, 4175 started by the suite or by the developer, never the user's ports), then the whole file 5 times (about the order the suite uses). Record runs and failures in Results.

### D2 Fix where the cause is

A product cause (for example the tab reads resources once before `service-scope` is attached and never again, or a listing error that leaves the tab empty) gets a failing unit test first, then the fix in shared code, then the loops again with 0 failures. A test race gets a wait on the state the user sees (the panel connected, the tab's list loaded) instead of a longer timeout. No retries.

### D3 No reproduction

0 failures in 30 single runs and 5 file runs: no code change apart from the diagnostic; Results state the numbers; the watch stays for the round 49 QA full suite, which counts it; closing it later is the user's decision.

## Risks / Trade-offs

- 30 runs give about a 26% chance to see a 1-in-100 flake; a rarer failure can hide. The QA full suite stays the second check, with the diagnostic now in place.
- A cause in the hook's resource listing touches Aurelia 1 too; then the Aurelia 1 tests of the file run in the same loop.

## Results

Not reproduced (D3). On the isolated servers 4192, 4174 and 4175, headless, `--trace=retain-on-failure`:

- the single test with `--repeat-each=30`: 30 passed, 0 failed (1.3 min);
- the whole `resources-devtools` file with `--repeat-each=5`: 45 passed, 0 failed (1.7 min).

No `RESOURCES-WATCH` line was seen. The diagnostic was checked once by forcing a timeout on a name that does not exist in a scratch copy of the spec (deleted afterwards): it printed the 31 tree labels, the start-pane text, `hook=[]` and `serviceScopeRendered=true`. `openResources` takes the app page as an optional third argument and prints the line only when given, so only this test prints it. No product code changed; the requirement is synced into `openspec/specs/resources-tab/spec.md` since the loops support it, and the watch stays for the round 49 QA full suite.
