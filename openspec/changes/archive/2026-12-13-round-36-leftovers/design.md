## Context

Round 36 QA report (HEAD `ecc092c4`) and code read on 2026-12-13:
- `extractComputedProperties` (`src/hook/component-extras.ts:70`) walks the view-model's prototype chain and lists every accessor with a getter; it does not look at the definition's bindables. `getComputedProperties` (`src/hook/install.ts:994`) wraps it in `readRoot` and `propertyWatch.annotate`.
- Aurelia 1 `BindableProperty.defineOn` (aurelia-templating `defineOn`, `_configureDescriptor`) defines `name`, `email`, `role` on `UserCard.prototype` as accessors whose `get` carries `getObserver`. The v1 `user-card` fixture declares them through `static $resource = { bindables: [...] }`. So a prototype scan would list them; the open question is why they show only 1.5-3 s after selection and not on the first read.
- `ProfilerTab.poll` (`src/panel/tabs/profiler-tab.ts:858`): while `awaitingReload` is true a not-recording answer is ignored; only a recording answer clears it.

## Goals / Non-Goals

**Goals:**
- Computed shows no bindable rows on Aurelia 1 or 2, at any time after selection.
- Reload and profile never shows "Recording…" for more than 5 s on a page that does not record.
- The next Break-and-resume error notice names its cause.

**Non-Goals:**
- Changing which class getters Computed lists.
- A product change for the Break notice without a reproduced cause.

## Decisions

D1. Cause first. Hypotheses, in this order:
- H1: the first Computed read runs before `defineOn` has put the accessors on the prototype (resource initialised lazily), and a later reload of the section (watch annotate, edit, poll) sees them.
- H2: the first read filters bindables somewhere (panel or hook) and a later refresh path does not.
- H3 (QA's guess): Aurelia 1's setter observers turn the data properties into accessors, and a scan that reaches them lists them. The current scan reads only the prototype chain, so this holds only if an accessor lands on a prototype.
Log the Computed names on each read in a short e2e probe on the v1 fixture; record the cause in Results.

D2. Fix: `extractComputedProperties` skips names that are bindables of the controller's definition (Aurelia 2 `definition.bindables`, Aurelia 1 `behavior.properties`), and on Aurelia 1 also any accessor whose `get.getObserver` is a function (the bindable descriptor's mark). Smallest change in the shared scan; both versions.

D3. `startRecordingState(activities, true)` arms a 5 s timer (`RELOAD_WAIT_MS`); when it fires, `awaitingReload = false`, so the next poll's not-recording answer runs `stop()`. A recording answer clears the timer; `detaching()` and `stop()` clear it too. Fake-timer unit test.

D4. Break notice: the check in `property-watch-devtools.spec.ts` records, on failure, the notice text plus the last `debugHost` call that returned an error (the panel already shows the hook error text; the spec reads it). No product change unless the cause shows.

## Risks / Trade-offs

- A class that declares a getter with the same name as a bindable (custom accessor bindable) loses its Computed row; it still shows under Bindables, which is where a user looks for it.
- 5 s may be short on a slow reload; the recording answer usually comes in about 1 s (round 36 median 1032-1057 ms), and after the stop the user can start again.

## Results

- Defect 1 cause: none of H1-H3. Aurelia 1 `defineOn` puts `name`, `email`, `role` on `UserCard.prototype` at definition time, so Computed listed them from the first read. A probe (10 reads over 3.7 s after selecting `user-card` on the Aurelia 1 fixture) showed all seven names on every read. The 1.5-3 s was the test: its poll counted the bindable `email` row (1) before the expanded `contact` child rendered, so it passed early; later the count was 2. Fix D2 in `extractComputedProperties` (`0d1d713d`); the probe then shows only `initials`, `isAdmin`, `displayName`, `contact`. The contact test now waits 3 s and checks one `email` row and no `name` row; it passes 3 of 3 runs on each fixture.
- Reload wait: `RELOAD_WAIT_MS` timer (`3aed84ac`), two fake-timer tests.
- Break notice: the Break and resume test records every panel `inspectedWindow.eval` that threw or answered `{ error }` and prints them as the failure message of the notice check.
- Break notice watch: `property-watch-devtools` 10 runs, 60 of 60 passed, no error notice; not reproduced, so no product change.
