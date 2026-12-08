## Why

RC1 is ready only when the whole build passes on the final code, including the checks no round runs by default: the production fixture build, the ten-minute soak, the store screenshots, the Store overhead measurement, the walkthrough gaps and a check of the package itself.

Roadmap feature id: `rc1-qa` (roadmap "Next: round 22", item 11; architecture §28 R22-11; `closeout-round-22.md` #30-#32 and "RC1 is ready when").

## What Changes

- One QA pass on the RC1 commit with every check listed in the design, a report `docs/team/qa-rc1.md`, and the local zip `aurelia-devtools-2.0.0-rc.1.zip` (scratch folder, never uploaded).
- Defects: fixed here if one session allows; otherwise they block RC1 as round 22 item 12.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `release-packaging`: ADDED "Release candidate gate".

## Impact

No `src` change unless a defect is fixed. New `docs/team/qa-rc1.md`; roadmap status line. Nothing is tagged, pushed or uploaded.
