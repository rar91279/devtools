## Why

Round 46 QA passed with no open defect, and no open backlog row can be built now within the rules: each one is manual, waits on an outside release, needs `chrome.debugger`, or needs publishing. The Project Owner records the decision per row so the next round starts from a clear list instead of inventing work.

Roadmap feature id: `round-47-backlog` (roadmap "Next: round 47", item 2).

## What Changes

Nothing is built. The decisions (also in the backlog "Round 47" section):

- Aurelia 1 Record origins Store watch: stays open. Silent in round 46 (4 of 4 runs, no `STORE-FLAKE` line), but closing a watch needs the user's word (the rule used for the missing-row watch and #151); QA counts it again in the round 47 full suite and proposes closing again.
- v2 Timeline recording cost 10.0 ms in one round 46 run (round 45: up to 9.4 ms): not picked, no product code changed in round 46 and the other two runs were inside the range; QA compares it in the round 47 `HOOK_MEASURE=1` runs.
- #101 / Waiting 1: not picked, built in round 45; closes when the user confirms the real WebStorm open (round 45 checklist (a) to (c)).
- Screen-reader pass (Waiting 6): not picked, manual only (round 45 checklist (g)).
- Auto-open DevTools: not picked, no Chrome API opens DevTools.
- #85 rest, npm helper: not picked, publishing stays out.
- Aurelia 1 leak flake: not picked, needs `chrome.debugger`.
- Waiting 7 to 10: not picked, each waits on an outside release.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
None.

## Impact

`docs/team/backlog.md` and design Results only. No code, test or spec change.
