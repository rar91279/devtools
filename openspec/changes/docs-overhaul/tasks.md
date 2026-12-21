# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they never run Playwright or the docs screenshot run (QA does, once). No product code, 0 hook bytes. No git worktrees. Leave `docs/antora/modules/ROOT/_AureliaDevTools.pdf` alone. Commit each finished task.

## 1. Verify

- [ ] 1.1 Design "Verify first" 1-3; the numbers table goes into the commit body of 2.4.

## 2. Build

- [ ] 2.1 `tests/docs-structure.spec.ts` (D4); it fails at HEAD.
- [ ] 2.2 Antora: split `sources-pane.adoc`, `picker.adoc`, `open-in-editor.adoc`; move Opting out and Apps in iframes to `index.adoc`; new nav (D1, D2); fix every xref.
- [ ] 2.3 Guide: same sections and order, Contents list, "Sources pane" (D3); `#troubleshooting` kept.
- [ ] 2.4 Duplicates and stale numbers (D5), guide and Antora together; the docs check passes.

## 3. QA

- [ ] 3.1 QA: unit, lint, build; the docs screenshot run once (images keep their names); read the nav in the Antora preview if `antora-tools` is available, else check the xref test result.
