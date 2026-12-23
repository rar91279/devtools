## 1. Verify
- [x] 1.1 Comparison list: every section of `docs/user-guide.md` against the Antora pages, with same, moved, dropped or kept
- [x] 1.2 Published addresses of the pages and anchors to link
## 2. Build
- [x] 2.1 Move the facts that only the user guide has into the pages (never `timeline.adoc`)
- [x] 2.2 Change `docs-structure`, `devex` and `release-files` tests to the new sources, red first
- [x] 2.3 Cut `docs/user-guide.md` to the introduction, install steps, note, links and leftover Timeline facts
- [x] 2.4 Follow the anchors in README, `docs/antora/README.md`, CHANGELOG, store texts, release notes and the Purpose of `property-watch-and-break`
- [x] 2.5 Unit tests, lint, build; the comparison list goes into this change folder as `comparison.md`
## 3. QA
- [ ] 3.1 Spot check ten moved facts and every dropped one against the old file
- [ ] 3.2 Antora build without warnings; every link of the short guide opens a page
- [ ] 3.3 `timeline.adoc` unchanged by the round's commits
