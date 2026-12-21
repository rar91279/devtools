## Context

Read on HEAD `a4a9c47e`. Bytes: `build/hook.js` 254,451 (unchanged by this change).

At HEAD (open):
- `memory-tab.ts:12` `NOT_ISOLATED`, shown by `showNotIsolated` (`:321`) in `memory-tab.html:46` and used as the cell title (`:340`) of the Page memory row, which renders only when some snapshot is isolated.
- `memory-tab.ts:17` `CREATIONS_NOTE` (two long sentences) as the creations empty state (`showCreationsNote`, `:304`).

## Verify first

1. Unit: on a not-isolated snapshot no `.memory-not-isolated` is rendered; fails at HEAD.
2. Grep `tests/`, `e2e/` and `e2e/docs/` for "cross-origin isolated", "Where Aurelia creates", `memory-not-isolated` and `memory-creations-note`.
3. Check that the isolated Page memory row still gets its cell title for a mixed session (one isolated snapshot, one not): `NOT_ISOLATED` stays as that title.

## Decisions

**D1** Delete the paragraph and `showNotIsolated`; keep `NOT_ISOLATED` for the cell title only.

**D2** `CREATIONS_NOTE` becomes the two sentences of the proposal; it still shows only as the creations empty state.

## Not done

- No second Record creations button in the note (ASK USER, default not built).
