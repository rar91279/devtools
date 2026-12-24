## 1. Versions
- [x] 1.1 Red tests: dep names, base path, missing package, wrong content type, other origin, two apps, iframe, no request elsewhere
- [x] 1.2 Installed versions through `getPackageVersions`; tooltip "Installed: <package> <version>"
## 2. Overview
- [x] 2.1 Version always in the header, with the reason when only the major is known
- [x] 2.2 Libraries row; differing versions set apart
- [x] 2.3 Links at the end; constants in `src/shared/docs-url.ts`
- [x] 2.4 e2e specs (not run), Antora pages, CHANGELOG (Unreleased); lint, unit tests, build
## 3. QA
- [ ] 3.1 `package-versions-devtools`, `overview-devtools`, `hydrated-app-devtools`
- [ ] 3.2 Once against a real Vite dev server of the fixture on a free port, never 5173
- [ ] 3.3 Regenerate `overview.png`; its alt text in `overview.adoc` follows the new picture
- [ ] 3.4 UX expert: the result next to the Vue picture, light, dark and narrow; suggestions only
