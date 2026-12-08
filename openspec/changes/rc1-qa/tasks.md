# Tasks

QA item. E2E headless, never `HEADED`, never ports 4180/4181. Local only: the zip stays in the scratch folder; nothing is tagged, pushed or uploaded.

## 1. Checks

- [x] 1.1 D1 unit, lint, build, fixture builds; record counts.
- [x] 1.2 D1 full Playwright once; Aurelia 1 specs three times.
- [x] 1.3 D1 docs screenshots (default) and `STORE=1`; commit regenerated store images.
- [x] 1.4 D1 soak ten minutes; readings in the report.
- [x] 1.5 D1 pre-hook bytes; `openspec validate --specs --strict`.

## 2. Measure and walk

- [x] 2.1 D2 Store overhead and recording cost.
- [x] 2.2 D3 walkthrough gaps.
- [x] 2.3 D4 package check.

## 3. Report

- [x] 3.1 `docs/team/qa-rc1.md`: every result, the D5 manual list, defects.
- [x] 3.2 Defects fixed here (TDD, each with its test) or listed as round 22 item 12.
- [x] 3.3 D6: roadmap status line; sync spec `release-packaging`; `openspec validate rc1-qa --strict`; archive `rc1-qa`. Archive left for after the 3.4 review, as `openspec-closeout` did.
- [x] 3.4 Senior Engineer review of any fix.
