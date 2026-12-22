# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They never run Playwright. Every step is its own commit; the body gives "hook.js <before> -> <after> (-n)".

## 1. Verify

- [x] 1.1 Design "Verify first" 1-5; write the results and the starting bytes into design.md.

## 2. Build

- [x] 2.1 H1 word-coded `FRAMEWORK_NAMES` from the generator (unit first: decoded set equals the current plain list; generator fails on a code character in a name).
- [x] 2.2 H2 `getNodeBindingInfo` keeps only what its readers use (unit: the repeat item scope still comes through `component-info`; method name pin green).
- [x] 2.3 H3 merge identical helpers (`deepStack`, `isFramework`, `isObject`, others found equal); touched unit specs green.
- [x] 2.4 H4 (not needed: 2.1-2.3 saved 5,053) only if 2.1-2.3 total under 3,000: repeated strings and the next `HOOK_SIZES=1` candidates, each with its callers grepped.
- [x] 2.5 Results table in design.md: each step, commit, bytes; total against 259,648.

## 3. QA

- [ ] 3.1 QA: unit, lint, build; `HOOK_MEASURE` A/B against the round 88 base (install time, heap, recording); full Playwright suite (covered by the round run), Services and Resources specs on both fixtures; `hook.js` at least 3,000 bytes under 259,648, or the Results explain why not.
