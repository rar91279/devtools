# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They write or update e2e specs but never run Playwright or the screenshot run. TDD: the failing unit test first. The UX expert reviews the footer before the commit.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; results in design.md.

## 2. Build

- [x] 2.1 Settings footer: the unofficial fork line with the link to the original, and the link line "User guide · Aurelia home page · Aurelia docs", all opening a new tab (unit first; panel and Elements pane share it).
- [x] 2.2 E2E: update footer text checks the new line breaks; one panel e2e asserts the four link `href`s and `target`.
- [x] 2.3 Antora header: "Aurelia" link to https://aurelia.io before "Aurelia docs" (only this line in `supplemental-ui`).
- [x] 2.4 `docs/user-guide.md` and `settings.adoc`: the footer paragraph.
- [x] 2.5 UX expert review recorded in design.md (light, dark, narrow pane).

## 3. QA

- [x] 3.1 QA: unit, lint, build; touched e2e specs headless, `HEADED=1` and `SLOW=4`; settings screenshot regenerated; Antora preview: badge, header links and footer in light and dark mode and at a narrow width; ponytail review.
