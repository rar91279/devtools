## Why

The user asked for "leakage checks" (`profiler-rethink.md` §6). A page cannot force garbage collection and Aurelia keeps some removed components on purpose (`if` caches, reused route components), so a naive "still in memory" list is mostly noise. Spike S1 showed that `queryObjects` from the extension's eval string runs a full garbage collection; controllers say whether they were disposed; the owner stack of item 1 says which hook added a listener, interval or subscription. Together they give a check a first-time user can follow without docs, with reasons and without false alarms from caches.

Roadmap feature id: `leak-check` (roadmap "Next: round 11", item 6; architecture §17 R11-6).
Dependencies: `profiler-activities` (owner stack, view-model hook wrappers), `memory-counts` (Memory tab, counts, Collect garbage).

## What Changes

- "Check for leaks" in the Memory tab opens a visible three-step guide: Start, Next, Check (Cancel at any step).
- While armed, the hook keeps `WeakRef`s to custom element controllers and hosts that deactivate, notes disposal, and attributes window/document listeners, intervals, message subscriptions and signal listeners to the running hook.
- Check runs a full garbage collection and reports removed components still in memory with reasons, the counts that grew on the second round trip, and the components kept for reuse by Aurelia.
- Fallback copy when garbage collection is not possible from the extension.
- Fixture `?leak`: a `leaky-panel` that adds a `resize` listener in `attached()` and subscribes to a message in `binding()` without removing either.
- Aurelia 2 only; hidden on Aurelia 1.

Out of scope: retainer paths and heap snapshots (Chrome's Memory panel), Aurelia 1 (round 12), detached DOM without a component.

## Capabilities

### New Capabilities
- `leak-check`: hook tracking and report, and the Memory tab guide and results.

### Modified Capabilities
None.

## Impact

- New `src/hook/leaks.ts`, `src/hook/vm-hooks.ts` (armed by the profiler or the check), `src/hook/install.ts`, `src/shared/types.ts` (`LeakReport`, `LeakReason`, `LeakStep`), `src/sidebar/sidebar-debug-host.ts` (Check eval string with `queryObjects`), `src/panel/tabs/memory-tab.*`, new `src/panel/tabs/leak-check.ts|html` registered in `src/panel/main.ts`, `src/sidebar/sidebar-app.css`.
- Fixture `e2e/fixtures/aurelia-app`: `src/components/leaky-panel.ts|html`, `home-page.html` (`?leak` toggle with `cache: false`), `main.ts` registration; rebuild `dist` and `dist-prod`.
- Tests: new `tests/hook-leaks.spec.ts`, `tests/leak-check.spec.ts`; new e2e `leak-check-devtools.spec.ts`; user guide and Antora `memory.adoc`.
- No new dependency or permission.
