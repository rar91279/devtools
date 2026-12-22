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

To be filled in by the developer (Verify first 4).
