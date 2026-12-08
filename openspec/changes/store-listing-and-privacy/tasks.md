# Tasks

TDD where there is code. `bun test`, `bun run lint` (zero warnings), `bun run build`; e2e headless, never `HEADED`, never ports 4180/4181. Local only: nothing uploaded. `dist/build/prehook.js` byte-identical.

## 1. Audit

- [x] 1.1 Map every manifest permission to code (grep plus reading `background.ts`, `devtools.ts`, `contentscript.ts`); write the table into `docs/store/listing.md`.
- [x] 1.2 A unit test (`tests/release-files.spec.ts`) that reads `manifest.json`, `PRIVACY_POLICY.md` and `listing.md` and checks the two delta scenarios; red first.
- [x] 1.3 Remove `activeTab` if unused (ASK USER default); full Playwright suite once.

## 2. Texts

- [x] 2.1 `docs/store/listing.md` per D2; the short description at most 132 characters (asserted in the unit test).
- [x] 2.2 `PRIVACY_POLICY.md` per D4; unit test green.

## 3. Images

- [x] 3.1 `STORE=1` pass in `e2e/docs/screenshots.spec.ts` per D3; run it; six files at the stated sizes (assert with the PNG header in the spec).
- [x] 3.2 The default screenshot run unchanged beyond noise.

## 4. Close

- [x] 4.1 Sync spec `release-packaging`; `openspec validate store-listing-and-privacy --strict`.
- [x] 4.2 Senior Engineer review: changes; the should-fix (JetBrains search in Settings also asks localhost) fixed in 45d59af.
