## Why

User decisions of 2026-12-20 (round 76): A5 yes and A4 yes. The built-in Validation Timeline rows from round 75 have two gaps the guide names today: a validation run that rejects (a custom rule crashed) adds no row, and a form opened after Record (its controller did not exist when recording started) adds no rows until the Timeline restarts.

Feature id: `validation-timeline-late-and-failed` (A5, A4; round 76 items 1 and 2). Dependency: round 75 `builtin-plugin-timeline` (archived), whose code lives in `src/hook-plugins/timeline.ts`.

Aurelia 1: both items work on Aurelia 1. aurelia-validation's `validate` rejects through the same promise chain as Aurelia 2's; the controller class is found without an instance through the global `validation-errors` attribute (Aurelia 1) and the root container's `IValidationController` factory (Aurelia 2).

## What Changes

- A rejected `validate` run adds one Plugins row tagged "Validation", titled "Validation failed: <message>", with the run's duration and the same `Object` and `Property` detail as a fulfilled run. The message is read as the Errors layer reads its rows' text (`errorText`) and is masked wherever Timeline rows are masked (Save to a file and the agent Timeline tool, by the Hide values pattern). The wrapper still returns the original promise unchanged.
- Controllers created after Record get rows: at Record the script also wraps, once, the Aurelia 2 `IValidationController` factory's `construct` (every new controller wraps its prototype the first time one is made) and the Aurelia 1 `ValidationController` prototype (from the global `validation-errors` attribute's `Lazy.of(ValidationController)`). A controller first met during a run is labelled then: "<component>.<property>" through the existing controller search, else its class name. Every original goes back on Stop, layer off and DevTools closing.
- The `shortcut:` comment in `timeline.ts` and the two guide sentences about the limits go.

## Capabilities

### Modified Capabilities
- `plugin-api`: built-in validation Timeline rows also for rejected runs and for controllers created after Record.

## Impact

`src/hook-plugins/timeline.ts` only (no `build/hook.js` change); unit `tests/hook-plugins-timeline.spec.ts`; e2e (written, QA runs) in `e2e/tests/plugins-devtools.spec.ts` and `e2e/tests/aurelia1-devtools.spec.ts`; `docs/user-guide.md` (Timeline Plugins row, Validation), Antora `timeline`, `validation`. Bytes measured with a prototype on HEAD and reverted: `build/hook-plugins.js` 15,959 to 16,054 (+95, item 1) to 16,656 (+602, item 2) of 20,000; `build/hook.js` 249,711 of 260,000 unchanged; pre-hook unchanged. No new dependency, permission or manifest change.
