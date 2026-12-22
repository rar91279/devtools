## Context

HEAD `55451711`. Round 86 QA notes: `docs/team/roadmap.md` ("Round 86 QA") and the 3.1 notes of `e2e-flaky-causes`.

- router:174 uses `openRouterTab` (`openPanelReady` with `getRouterSnapshot`, then waits for the `users/:id` route row) and `realKey(panel, 'KeyF', …, { target: '#tab-router', effect })`. The Find route input may not be rendered or focusable yet when the key lands, or the shortcut handler is bound to a tab element that re-renders.
- router:159 goes from 4192 (Aurelia 2) to `http://localhost:4175/` (Aurelia 1) and polls `navigate?.value ?? 'no field'` for 10 s. "no field" means the Router tab has no Navigate input: the router snapshot on the new app is missing or still loading.
- services-first-visit scenario c reloads twice and then shows Services from Components. Ending on `root:0` matches a late answer from an earlier read (ponytail 3, built in `round-86-followups` F3) or a selection that is set before the container list of the new page arrived.

## Verify first

Developers do not run Playwright. Each cause is found by reading the code paths, and, where a unit test can reproduce it, with that unit test.

1. router:174: read the Router tab's Ctrl+F handler and where it is bound. Check whether it needs the Find route input to exist and whether `realKey`'s effect check waits for that input. Write the cause.
2. router:159: read how the Router tab reloads its snapshot after a page change (`router-tab.ts` and the shell's detection refresh, `app-started` since round 86 R2). Check whether a snapshot read that answers "no router" during the new page's start is ever read again. If it is not, that is a product cause (a real user would see an empty Router tab until the next change): fix it in product code with a unit test.
3. services-first-visit c: after `round-86-followups` F3 is built, check whether F3 covers the `root:0` selection. If not, read how the selection is chosen after a page change and write the cause.
4. Record each cause and fix in this file under "Causes" before the commit.

## Decisions

- A test-side fix waits for the state the test reads next (an element, an attribute, a hook answer), never a fixed time.
- A product fix gets a unit test and a spec line in the capability it changes (added to this change's specs).
- If a cause cannot be found from the code, the test is listed for QA with what to record in a failing run (panel text, console errors, the hook's answers), and no change is made.

## Causes

Found by reading the code at 78332bb1; no Playwright run (testing rule).

1. **router:174 (Ctrl+F), product.** The Router tab listened for its shortcuts on `window` in the bubble phase. In real DevTools the extension API's keyboard forwarder listens on `document` (bubble), so it saw Ctrl+F first, found it not yet handled and forwarded it to the DevTools window, whose Find bar then took focus. Our `focusSearch` focuses "Find route" one task later, so the result depended on which side ran first: slow CPUs (`SLOW=4`) lost the race. Messaging had the same defect and was fixed the same way in 3f87398e. Fix: the Router tab listens on `window` in the capture phase and stops propagation of a key it acts on (Ctrl/Cmd+F, Alt+O, Alt+C). Unit test: a `document` listener standing in for the forwarder sees only Ctrl+G. The Timeline, Profiler, Memory, inspector and property-list window listeners use the same bubble pattern; listed in `docs/team/backlog.md`, not changed here.
2. **router:159 (Navigate field on the second app), product.** On a move to another origin the Router tab reads the snapshot once (`onPageNavigated`). `evalHookAt` waits for the hook install, and the hook installs before the Aurelia 1 app has composed under `SLOW=4`, so the read answers `no-router` and the Navigate field is not rendered. Nothing read again: the Aurelia 1 router finishes its first navigation before `aurelia-composed` (pre-hook comment), and the hook taps the router only on that event, so no `end` navigation event follows; Aurelia 1 sends no `app-started`; the tab does not follow detection. A real user saw "No router registered" on the new app until switching tabs or pressing Refresh. Fix: the panel's `refreshOptionalTabs`, which runs once the new app is detected and on every app or plugin change, has the Router tab read its routes again when an app has a router; and each Router tab read carries a number so an older answer (the early `no-router`) cannot overwrite a newer one. Unit tests in `panel-app.spec.ts` and `router-tab.spec.ts`. The e2e spec needs no change.
3. **services-first-visit Aurelia 1 scenario c, test-side.** F3 (`round-86-followups`) drops late container-list answers, but the `root:0` miss has another cause. After the second reload the helper clicks the `service-scope` row while Components still lists the previous page's rows (`previousTree`); that click only starts the path restore (`restoreClicked`), it does not select. The helper then opens More actions at once, and the inspector still shows the shell's current selection, which after a reload follows Chrome's `$0` (the app root). Show in Services on the root component asks `findContainerId` for it and gets `root:0`. The product does what it shows; the test acted before the selection it meant. Fix: the helper waits until `selectedElement.name` is `service-scope`, clicking the row again until then, before it opens More actions.
4. **router:185** is fixed by `round-86-followups` F2 and only rechecked by QA.

What QA should record if scenario c still misses: the panel's `selectedElement.name` when Show in Services is clicked, the answers of `findContainerId`, and the Services `selectedContainerId`.
