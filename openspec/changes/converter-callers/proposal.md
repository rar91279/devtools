## Why

R4 (Discourse 6430 "Debugging from a value converter", 11 posts, 7 likes; aurelia #2157): with a breakpoint in a converter's `toView`, the developer cannot tell which binding and component called it. At HEAD Resources › Used in lists where a converter is written in rendered templates (static, from the expressions); nothing shows which binding called it at run time.

Aurelia 2 2.0.0-rc.2 has #2157: `evaluatorUseConverter` passes `{ source: viewModel, binding }` to converters that set `withContext = true`. Only opted-in converters get it, and the devtools cannot read an argument. Every v2 binding class has a `useConverter(name, mode, value, args)` method (`this` is the binding), so a recording-only wrapper on those prototypes sees the binding for every converter. Aurelia 1 calls `ValueConverter.prototype.evaluate(scope, lookupFunctions)` on the expression node: the scope gives the component, the node gives the expression, but no binding or target.

## What Changes

- While the Timeline records, the hook counts value converter calls per converter and caller: the component, the binding expression, the target (v2), the direction (`toView`/`fromView`) and the count; capped (100 converters, 50 callers each).
- Resources › a value converter's detail gets "Calls while recording", one row per caller: the component (link to Components), the expression, the target and "×N". Shown only when there are calls; the header title says it fills while the Timeline records.
- The Sources pane, paused inside a converter while the Timeline records, shows the calling component and reads "Called by <component>" with the title naming the converter, the expression and the target.
- Aurelia 1: component and expression, no target; the Calls header title says "Aurelia 1 does not pass the binding to a converter, so the target is not known."
- No Timeline row per call: a converter runs on every update of every binding that uses it, which would flood the Timeline (ASK USER 3, default: Resources and the Sources pane).

## Capabilities

### Modified Capabilities
- `timeline-recording`: converter calls counted while recording, flag-only cost otherwise.
- `resources-tab`: Calls while recording in a value converter's detail.
- `sources-sidebar`: Called by while paused in a converter.

## Impact

`src/hook/timeline.ts` (patch next to `patchEvents`), `src/hook/v1-timeline.ts`, a hook call `getConverterCalls(name)`, `src/hook/agent-tools.ts` not touched, `src/panel/tabs/resources-tab.*`, `src/sources/` and the shared Sources pane read, `src/shared/types.ts`, unit specs, e2e on both fixtures (both fixtures need a converter a binding reads with a breakpointable `toView`: both have `probeLocale` on `home-page`), docs (Resources, Sources pane, Timeline). Hook about +1,300 bytes, wrappers installed when recording starts and gated by one flag. Aurelia 1 partial, Aurelia 2 full.
