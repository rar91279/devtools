# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Saved page (S7)

- [x] 1.1 `tests/profiler-tab.spec.ts`: Start with `getPageUrl` resolving `http://localhost:4173/users/1`; Stop with a `getPageUrl` that never resolves afterwards; Save right after Stop writes `page.url` `http://localhost:4173/users/1` and the file name `aurelia-profile-localhost-…`.
- [x] 1.2 Unit: `getPageUrl` answers `/users/1` at Start and `/users/2` later; the saved page is `/users/1`.
- [x] 1.3 Unit: Stop answering `'not recording'` sets `page` to the start page; Save then names it.
- [x] 1.4 Unit: Reload and profile saves the URL read before the reload; Load then Close restores the start page.
- [x] 1.5 Implement D1 and the `aureliaVersion` getter.
- [x] 1.6 E2E `profiler.spec.ts`: the existing Save tests still name the fixture's host in the file name and `page.url`.

## 2. JetBrains refusal (S2), only after the user's check (D3)

Not done in this change. Moved to `docs/team/backlog.md` "Waiting" item 1 on 2026-12-13 (round 38 close-out), so the change is archived with group 1 only, as D3 allows. The two tasks as they stood:
- 2.1 Record the twelve results in this file and in roadmap item 4.
- 2.2 Outcome A: add the observed statuses to `openspec/specs/component-source-navigation` (GIVEN lines) and the e2e stub comment. Outcome B: unit first (`/api/about` 200, file 403 gives the refusal text; file 404 gives the could-not-find text), then `openEditorUrl`, the e2e stub statuses, the spec and the user guide "Open in editor".

Observed on 2026-12-13 without changing any IDE setting (curl, no `Origin` header): WebStorm 2026.3.0.1 answers on 127.0.0.1:63342; `GET /api/about` 200 (`productName` WebStorm, build 263.7307.348); `GET /api/file/qa38-no-such-dir/qa38-no-such-file.ts` 404. Its `other.xml` (read only) has `BuiltInServerOptions allowUnsignedRequests="true"`, so both results are for the setting on. D3 needs `/api/about` with the setting off; that check is the user's own step.

## 3. Docs

- [x] 3.1 Sync `openspec/specs/profiler-tab-ui`.

## Result (group 1)

- `reloadAndProfile()` awaits the page read before `reloadAndRecord`, instead of only starting it (D1), so the read cannot race the reload.
- The two Save e2e tests start recording on `/` and navigate to `/users/1` while recording; they now expect `http://localhost:4173/` as the saved page.
- Group 2 waits for the user's check; backlog "Left out of round 17" item 10.
