## Why

Round 84 Memory small findings of `docs/team/tab-review-2026-12-21.md` still open at HEAD: 3.41 (component names in the summary are plain text), 3.42 (rows whose change is "–" are not muted, although `memory-tab` "Counts table" already requires it), 3.45 (the disabled "Check for leaks" does not say why), 3.46 (leak check growth lines repeat what a leak reason above already says). Already built: 3.43, 3.44, 3.47 (round 81), 2.14 (round 83).

## What Changes

- The component names in the Memory summary ("Most used: user-card (3 instances)", "(user-card +1)") are links that open Components with the name searched.
- Count rows whose Change is "–" are muted (the existing requirement, now built and tested).
- "Check for leaks", disabled while creations record, has the title "Stop recording creations first".
- The leak check leaves out a growth line whose measure a shown leak reason already explains: Components while a leak row is listed; Window and document listeners for a "Still listening on" reason; Message subscribers for a subscription reason; Signal subscribers for a signal reason; Bindings for a "bindings are still bound" reason.

## Capabilities

### Modified Capabilities
- `memory-tab`: muted unchanged rows (scenario), linked names in the summary, the reason on the disabled leak button.
- `leak-check`: growth lines only for what no reason explains.

## Impact

`src/panel/tabs/memory-tab.ts|html|css`, `src/panel/tabs/leak-check.ts`, unit specs, the Memory and leak-check e2e. 0 hook bytes. Aurelia 1 and 2 (the leak check is Aurelia 2 only, as today).
