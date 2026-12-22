## Why

`build/hook.js` is 259,648 of its 260,000-byte bar (352 left, HEAD `c494507b`). Rounds 85 to 87 each spent most of what was left, so the next hook-side fix or feature cannot fit. The user's bar stays; the room has to come from the hook itself. Round 88 frees at least 3,000 bytes without losing behaviour.

## What Changes

Cuts only; every public hook method, its arguments and the fields its readers use stay. In this order, measured after each step:
- H1 Framework class names: `src/hook/framework-names.ts` holds 463 Aurelia 2 class names as one 8,253-character list (9,492 bytes in the bundle). The generator writes it word-coded (the most common CamelCase words, such as `Binding` ×76, `Attribute` ×25, `Validation` ×22, `Command` ×23, `Event` ×30, stand for one character each) and the module decodes it once on load into the same `Set`. Estimated -2,800 to -3,200 bytes.
- H2 `getNodeBindingInfo` (`install.ts:956-1056`): its only reader (`component-info.ts:145`) reads `overrideContext`. The `bindings`, `interpolations` and `nearestComponent` parts, and the expression unparse they run, go if no other caller reads them. Estimated -500 to -900.
- H3 Helpers written twice: `deepStack` (`creations.ts:22`, `origins.ts:23`), `isFramework` (`message-log.ts:48`, `messaging.ts:29`), `isObject` (`property-path.ts:21`, `scope-chain.ts:15`), and others the developer finds equal in behaviour. Estimated -150 to -400.
- H4 Only if H1 to H3 stay under 3,000: repeated prose strings (for example "This component is no longer on the page." twice) and the next `HOOK_SIZES=1` candidates, each checked against every caller.

## Capabilities

### Modified Capabilities
- `release-packaging`: the round 88 build is at least 3,000 bytes under the round 87 size with every hook method kept.

## Impact

Code: `scripts/gen-framework-names.ts`, `src/hook/framework-names.ts`, `src/hook/install.ts`, `src/hook/component-info.ts`, `src/hook/creations.ts`, `src/hook/origins.ts`, `src/hook/message-log.ts`, `src/hook/messaging.ts`, `src/hook/property-path.ts`, `src/hook/scope-chain.ts`, maybe a small shared helper module; unit specs (`tests/framework-names.spec.ts`, `tests/hook-services.spec.ts`, `tests/hook-resources.spec.ts`, the method-name pin). No visible change. `hook-plugins.js` and the pre-hook unchanged. QA runs `HOOK_MEASURE` A/B against the round 88 base.
