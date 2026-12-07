## Why

RC1 must ship with valid main specs and no finished change left open. When round 22 starts, the changes of rounds 19 (leftovers), 20 and 21 are built but not archived (archiving is a process step), round 22's own changes follow, and three older changes are still open: `workspace-editor-root` (optional task 5.2), `save-page-and-ide-refusal` and `devtools-link-handler` (both waiting on the user's manual checks).

Roadmap feature id: `openspec-closeout` (roadmap "Next: round 22", item 10; architecture §28 R22-10; `closeout-round-22.md` #28, #29).

## What Changes

- Every finished change synced and archived (`openspec archive <id>`).
- `workspace-editor-root`: task 5.2 closed as won't do with its reason, then archived.
- `save-page-and-ide-refusal` and `devtools-link-handler` stay open (backlog "Waiting"; RC1 can ship without them).
- `openspec validate --specs --strict` passes for every main spec.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
None. Process only: `.openspec.yaml` sets `skip_specs: true`.

## Impact

`openspec/changes/*` moved to `openspec/changes/archive/`, `openspec/specs/*` synced, `openspec/changes/workspace-editor-root/tasks.md`. No code.
