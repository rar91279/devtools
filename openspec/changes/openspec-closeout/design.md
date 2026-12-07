# Design

## Context

Open at planning (2026-12-07): round 20 `hook-value-modules`, `hook-snapshot-modules`, `hook-install-wiring`, `editor-open-module`, `styles-per-area`, `round-19-leftovers`; round 21 `scope-chain`, `data-flow-scopes`, `editing-gaps`, `aurelia1-router-details`, `soak-check` and its leftovers change; round 22 items 2-9 and the round 21 leftovers change; older `workspace-editor-root`, `save-page-and-ide-refusal`, `devtools-link-handler`.

## Decisions

**D1 Order.** Archive oldest first, one commit per change (`docs(openspec): archive <id>`), so a sync conflict shows on the change that caused it. Each archive only after `openspec validate <id> --strict` and a check that every task is ticked or marked won't do with a reason.

**D2 workspace-editor-root.** Task 5.2 becomes `- [x] 5.2 Won't do (round 22): depends on DevTools internals; the 5.1 e2e cases prove the file is served and read.`; then archive.

**D3 Waiting changes.** Not archived; `backlog.md` "Waiting" 1 and 2 point to them.

**D4 Final check.** `openspec validate --specs --strict` exit 0; `openspec list` shows only the two waiting changes and `rc1-qa` (archived at the end of item 11).

## Copy

None.

## Risks

- Two changes that edit the same main spec requirement in sequence: archiving oldest first applies them in build order; a conflict is fixed in the spec by reading the later change's intent.
