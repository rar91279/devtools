# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Text

- [ ] 1.1 Unit (`tests/value-preview.spec.ts`): the preview texts, invalid date, empty error message, nested preview, a cross-realm Date (`Object.prototype.toString`).
- [ ] 1.2 Implement D1, D2.

## 2. Rows

- [ ] 2.1 Hook unit: Date, RegExp and URL rows are leaves and not editable; an Error row expands to `name`, `message`, `stack`, `cause`.
- [ ] 2.2 Implement D3.

## 3. Payloads and Copy

- [ ] 3.1 Unit: `sanitizeForTransport` and `toJson` cases of D4.
- [ ] 3.2 Implement D4.

## 4. E2E, docs, build

- [ ] 4.1 Add `createdAt = new Date(Date.UTC(2026, 11, 7, 10))` to one v2 fixture component; rebuild the fixture.
- [ ] 4.2 E2E (inspector spec): the row text and no expand arrow.
- [ ] 4.3 Sync `openspec/specs/component-inspector`; user guide "Live values and editing" (how built-ins show); Antora `components.adoc`.
- [ ] 4.4 `bun run build`.
