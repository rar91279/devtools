## Why

The docs must describe the build that ships. At HEAD `README.md` opens with "WIP … not yet available on the Chrome Web Store", says "Aurelia panel with six tabs" (there are nine) and lists no Profiler, Memory or Plugins; `TODO.md` is the upstream to-do list with shipped work still unchecked (virtual scrolling, profiling, CI); the user guide and the Antora pages were last read as a whole before rounds 20-22 changed copy and limits.

Roadmap feature id: `readme-and-guide` (roadmap "Next: round 22", item 8; architecture §28 R22-8; `closeout-round-22.md` #24-#26, #83).

## What Changes

- README: RC status line instead of WIP; Features with the nine tabs and the Elements pane; Current Limitations points to the guide; Release Process names pre-releases.
- `TODO.md` deleted (ASK USER round 22, default yes); every line is decided in `closeout-round-22.md` #26.
- User guide: one pass per section against the RC1 build; Known limitations updated, including the Profiler own-time overlap.
- Antora pages carry the same text as the guide; `CLAUDE.md` Key Files and Build Output checked against the round 20 layout.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
None. Docs only: `.openspec.yaml` sets `skip_specs: true`.

## Impact

`README.md`, `TODO.md` (deleted), `docs/user-guide.md`, `docs/antora/modules/ROOT/pages/*.adoc`, `CLAUDE.md`, `docs/deployment.md` links. No code.
