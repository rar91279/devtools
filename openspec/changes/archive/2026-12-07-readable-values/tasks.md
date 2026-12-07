# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Text

- [x] 1.1 Unit (`tests/value-preview.spec.ts`): the preview texts, invalid date, empty error message, nested preview, a cross-realm Date (`Object.prototype.toString`).
- [x] 1.2 Implement D1, D2.

## 2. Rows

- [x] 2.1 Hook unit: Date, RegExp and URL rows are leaves and not editable; an Error row expands to `name`, `message`, `stack`, `cause`.
- [x] 2.2 Implement D3.

## 3. Payloads and Copy

- [x] 3.1 Unit: `sanitizeForTransport` and `toJson` cases of D4.
- [x] 3.2 Implement D4.

## 4. E2E, docs, build

- [x] 4.1 Add `createdAt = new Date(Date.UTC(2026, 11, 7, 10))` to `plain-note` on both fixtures; rebuild them.
- [x] 4.2 E2E (inspector spec): the row text and no expand arrow.
- [x] 4.3 Sync `openspec/specs/component-inspector`; user guide "Live values and editing" (how built-ins show); Antora `components.adoc`.
- [x] 4.4 `bun run build`.
