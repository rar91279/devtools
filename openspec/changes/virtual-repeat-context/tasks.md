# Tasks

## 1. Verify

- [x] 1.1 Design "Verify first" 1-2; results in design.md.

## 2. Build

- [x] 2.1 Unit first in `tests/hook-scope-chain.spec.ts` (label, Repeat context values, a recycled row, `$previous` on and off, Aurelia 1), then D1, D2, D4.
- [x] 2.2 Unit first in `tests/hook-data-flow.spec.ts` (upstream and downstream through virtual-repeat, `$previous` ends the chain, Aurelia 1), then D3.
- [x] 2.3 Guide and Antora: name `virtual-repeat` and `$previous` where Repeat context is described; the D5 limit. Record the bytes here: hook.js 255,321 to 255,634, +313 of 500.

## 3. QA

- [ ] 3.1 QA: unit, lint, build; existing scope-chain and reactivity e2e as regression; `scope-chain-devtools` now also expects a `$previous` row for the second user-card. Screenshots that show Repeat context of a second or later item get that row.
