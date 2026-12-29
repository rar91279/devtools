## Context

After R100/13 and R100/15 `hook.js` has about 17 bytes left. Seen as repeated: the closed shadow host in `overlay.ts` and `updates.ts`; `JSON.parse` with `Invalid JSON: …` in `store.ts` (twice) and `messaging.ts`; 41 times `catch (error) { return errorOf(error); }` beside `guarded` in `install.ts`; the wrappers of `timeline.ts` that enter and leave both causes; `win?.history` and router patches of both versions.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. `HOOK_SIZES=1 bun x vite build --mode hook` for the largest modules; measure each merge alone.
2. The hook must load the calls of a published panel unchanged: names and results of all calls stay.
3. The hook is evaluated in the page: no merge may move work to the load or into a hot path (`updateTarget`, `handleEvent`).

## Decisions

- Goal: at least 200 bytes back, so R100/17 has room for all three. Stop when it is reached; what is left is written down.
- One commit per merge, each with its bytes.
- Only merges that also read better. No tricks with names for the minifier.
- `guarded` moves to `error-text.ts` when the plain functions use it.

## Risks

- A wrong merge breaks a page, not a panel. The unit tests of the touched module run after each merge.
