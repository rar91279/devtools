# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>`.

## 1. Fixture and spike

- [x] 1.1 Add `e2e/fixtures/aurelia-app/public/frames.html` (title "Frames", a same-origin `<iframe src="/" title="Embedded app">` and a cross-origin `<iframe src="http://localhost:4174/" title="Embedded production app">`). With real DevTools over CDP (`e2e/helpers/devtools-cdp.ts`), check `getResources()` document entries and `inspectedWindow.eval(..., { frameURL })` into both iframes; record the cross-origin result in `docs/team/aurelia-capabilities.md` (new §16) and in design D2/Risks.

## 2. Debug host

- [x] 2.1 `tests/sidebar-debug-host.spec.ts`: a guard test that the class calls `inspectedWindow.eval` only inside `evalIn`; every public method passes `{ frameURL }` when an iframe is selected and `{}` otherwise. Implement D1 and switch all call sites.
- [x] 2.2 Tests for `listFrames` (documents, de-dup, probe result, probe exception -> not inspectable, debounce, no timer) and the receiver filter (spec delta scenarios). Implement D2 and D5; `InspectedFrame`/`FrameSelectMessage` in `types.ts`.

## 3. DevTools page

- [x] 3.1 `tests/devtools.spec.ts`: `au-devtools:frame` installs the hook with `{ frameURL }`, turns streaming off in the old frame and on in the new one, re-applies the pref table there; the top frame path is unchanged. Implement in `devtools.ts`.

## 4. Panel

- [x] 4.1 `tests/panel-app.spec.ts`: Frame select hidden without Aurelia iframes, options and labels, disabled " (cannot inspect)", switching calls `selectFrame`, reloads tabs and announces; frame gone falls back with the announcement; top navigation resets. Implement in `devtools-shell.ts`, `panel-app.ts|html`, CSS in `panel-app.css` (tokens, container query).

## 5. E2E, docs, build

- [x] 5.1 `e2e/tests/iframe-apps-devtools.spec.ts` (real DevTools): open `frames.html`, choose the same-origin frame, see its tree, select `counter`, edit a property and see the iframe update, hover highlight inside the iframe; the cross-origin frame per the spike result; v1: one check that the v1 fixture inside an iframe is listed (load it from the v1 server in a second `frames-v1.html` only if the spike shows no extra fixture work is needed, else note it in `backlog.md`).
- [x] 5.2 Sync `openspec/specs` (`frame-selection`, `hook-event-stream`); user guide and Antora (`index.adoc` or a new "Frames" section in `components.adoc`, `troubleshooting.adoc` "My app runs in an iframe"); Known limitations: sidebar stays on the top frame, same-URL iframes, cross-origin result; architecture §5 frame note updated.
- [x] 5.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
