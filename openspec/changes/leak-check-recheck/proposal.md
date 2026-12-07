## Why

Check for leaks can report a component that was removed a moment ago as "still in memory". Round 20 `round-19-leftovers` (a) measured it at 7 of about 350 runs of the Aurelia 1 route round trip under load and took it for garbage collection timing. A user gets a false leak, and the RC1 suite flakes on that test when it runs on several workers.

Roadmap feature id: `leak-check-recheck` (roadmap "Next: round 22", item 2; architecture §28 R22-2; `closeout-round-22.md` #2; `backlog.md` cross-cutting "Flaky v1 leak check", now closed there).

## What Changes

- Planned: recheck once after a 1 s wait. Built, measured, and reverted: it did not lower the rate (see design "Measurements").
- Fallback D3: the user guide (Check for leaks and Known limitations) and Antora (`memory.adoc`, `troubleshooting.adoc`) say that a removed component can rarely show with no reason and how to confirm.
- No product code change, no new hook method, no new button.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `leak-check`: ADDED "Rare false report is documented".

## Impact

`docs/user-guide.md`, Antora `memory.adoc` and `troubleshooting.adoc`, spec `leak-check`. The e2e suite runs on one worker (`e2e/playwright.config.ts`), where the false report was not seen in this round. No permission, no dependency, no pre-hook bytes.
