# Tasks

Process only. No build or e2e.

## 1. Archive

- [x] 1.1 List open changes (`openspec list`) and check each one's tasks; record any unticked task without a reason as a blocker (back to its item, not archived). Result: no blocker; the only open tasks were the Senior Engineer reviews of the round 22 items, ticked with their results, and the waiting changes `save-page-and-ide-refusal` and `rc1-qa`.
- [x] 1.2 D2 for `workspace-editor-root`.
- [ ] 1.3 Archive every finished change oldest first (D1), one commit each.

## 2. Check

- [ ] 2.1 `openspec validate --specs --strict` exit 0; fix wording errors in main specs only where the build already matches.
- [ ] 2.2 `openspec list` as in D4.
- [ ] 2.3 `openspec validate openspec-closeout --strict`; Senior Engineer review.
