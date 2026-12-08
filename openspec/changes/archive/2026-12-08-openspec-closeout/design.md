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

## Build notes

- **`devtools-link-handler` archived.** D3 kept it open for the VS Code check; the user passed that check on 2026-12-07 (backlog "Waiting" 2), so it is archived. Its devtools-settings delta (the Link handling sentence in Settings) was superseded later by the requirement that Settings no longer shows that sentence; the main spec keeps the later intent. Only `save-page-and-ide-refusal` waits.
- **Archived with `--skip-specs`.** Every change synced its deltas when it was built. A throwaway check confirmed that every ADDED and MODIFIED requirement and scenario name of each delta is in its main spec and every REMOVED one is gone; the only miss was the superseded link-handler sentence above. Archiving with the sync would have failed on ADDED requirements that already exist.
- **Review tasks.** The Senior Engineer review task of each round 22 item was unticked although the review ran; each is ticked with its verdict and fix commit.
- **Order.** `workspace-editor-root` was archived last, not first: strict validation of its delta failed on three requirements over 500 characters, the same text that failed in the main specs. With `--skip-specs` the order changes nothing in the main specs.
- **Long requirements (2.1).** 52 main spec requirements in 21 specs failed `--strict` only because their text was over 500 characters. Each is split at sentence boundaries into requirements that state one behaviour; wording is kept (a split-off sentence gains its subject and SHALL where it needs one), the scenarios that test a split-off part move with it, and a part with no scenario gets one that restates its text. No behaviour changed. The `workspace-editor-root` delta got the same split.
- **This change** stays open until its Senior Engineer review (task 2.3), then `openspec archive openspec-closeout --yes --skip-specs`.
