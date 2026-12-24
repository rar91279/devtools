## Why
"Record origins" is off by default because each publish and dispatch then takes a stack. Nobody has measured what it would cost to leave it on. Feature: message and store origins, round 94 item 9. Depends on: all hook items of the round. Measure only.

## What Changes
- A benchmark and a note `docs/team/record-origins-cost.md` with numbers and a recommendation. The default does not change; the user decides.

Aurelia 1 and 2 are both measured.

## Capabilities
### Modified Capabilities
- `message-bus-inspection`: the default is written down.

## Impact
One opt-in test (`ORIGINS_BENCH=1`) and the note. 0 bytes.
