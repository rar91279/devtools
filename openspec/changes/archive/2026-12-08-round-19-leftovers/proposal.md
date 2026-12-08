## Why

Round 19 QA passed (2664 unit, lint clean, Playwright 534/534, Aurelia 1 specs x3 120/120, screenshots 18/18, pre-hook 3753 bytes). It left one test-reliability fault, two e2e gaps on code that round 20 is about to move, and the roadmap names two review nits for this slot if there is room:

- The Aurelia 1 leak check e2e "reports no leak for a route round trip on Aurelia 1" failed once under full-suite load ("3 removed components are still in memory") and passed alone and in QA (QA known limit 5, `backlog.md` "Flaky v1 leak check under full-suite load"). If the cause is ours, a user gets the same false "still in memory" report; if it is the test, the round 20 rule "the full Playwright suite with no change" cannot be trusted while it flakes.
- No e2e proves that the inspector's Dependency injection section creates no instance on a real Aurelia 2 app (QA known limit 6); only unit tests with a mocked container do. Round 20 `hook-snapshot-modules` moves exactly that code (`existingInstance` use in the DI snapshot).
- No e2e covers a routed Aurelia 1 component that registers its own services (QA known limit 2, second half); only unit tests do. Round 20 `hook-snapshot-modules` moves the v1 dependency code (`v1Dependency`, `registrationName`) that Show in Services relies on.
- Review nit 11 (`code-review-rounds-13-14.md`): the Components tab's "not on the reloaded page" note is a `role="status"` paragraph inserted with its text by `if.bind`, which screen readers often miss. An accessibility fault.
- Review nit 8: `isSpan` in `src/panel/profile-file.ts` checks a request's `url` but not `status` or `timing`, so a hand-edited profile file with `timing: { connect: "x" }` loads and a getter that formats it throws and blanks the detail.

Roadmap feature id: `round-19-leftovers` (roadmap "Next: round 20", item 6, built first).
Dependencies: round 19 `inspector-di-no-create`, round 18 `round-18-leftovers` (v1 Services tree, `registrationName`), round 17 leak check on Aurelia 1.

Left out of this change (to `backlog.md` "round-21 candidates"):
- QA known limit 1 (v1 templates compiled before Record get no compile row): a missing feature, already the candidate "app-start compile rows on v1"; not a cleanup.
- QA known limit 2, first half (no e2e hovers a v1 template-controller row): the hover runs through the overlay code, which no round 20 item touches; the rows themselves have v1 e2e (`aurelia1-devtools.spec.ts` "template controller rows").
- QA known limit 3 (a v1 view bound but never attached keeps its Performance track start time until its next bind): rare (a view bound and never attached), only a wrong start on one span; `timeline.ts` is not touched in round 20.
- QA known limit 4 (the v1 plugin shape tests could match a look-alike app object): theoretical, no user met it, and a false match only shows an extra panel.

## What Changes

- The v1 route round-trip leak check flake is reproduced under load and its cause fixed: in the product when our code or the collection rounds leave removed components alive (a false report users would see), in the test when the test checks too early. If it does not reproduce, nothing in the product changes and the backlog note says so.
- New e2e on the v2 fixture: selecting `di-modes` and refreshing its Dependency injection section constructs no `RequestId`.
- New e2e on the v1 fixture: a routed component with its own registrations is listed in Services and Show in Services selects its own container.
- The Components tab announces the "not on the reloaded page" note through the shared live region (as the full-match branch already does); the visible line stays and is no longer its own `role="status"`.
- A loaded profile file whose request `status` is not a number or whose `timing` is neither `"hidden"` nor three numbers is refused with the existing "This file is not an Aurelia DevTools profile."

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `di-introspection`: MODIFIED "Dependencies are read without creating instances" (adds an e2e scenario).
- `service-registry-inspection`: MODIFIED "Aurelia 1 container tree" (adds an e2e scenario).
- `component-tree-ui`: ADDED "Reload note is announced".
- `profiler-tab-ui`: ADDED "Profile request fields are checked".
- `leak-check`: only if the flake's fix changes a written rule ("Collection by allocation" or "Garbage collection from the panel"); the delta is added in the session then.

## Impact

`src/panel/tabs/components-tab.ts|html`, `src/panel/profile-file.ts`, possibly `src/sidebar/sidebar-debug-host.ts` / `src/hook/leaks.ts` (only if the flake's cause is there), unit tests (`components-tab-reload.spec.ts`, the profile-file spec), `e2e/tests/leak-check-devtools.spec.ts`, `e2e/tests/inspector-*.spec.ts` or `di-*.spec.ts` (v2 DI), `e2e/tests/aurelia1-devtools.spec.ts`. Fixture: v2 `services.ts` exposes the `RequestId` count on `window` (no visible change); v1 only if `plugin-demo` does not serve (design D3). No visible text change, no new copy, no new permission, no dependency, no pre-hook bytes, no screenshot change.
