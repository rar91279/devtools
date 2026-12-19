## Context

Code read on HEAD `5ebb25cf` (round 70 archived).

- `src/hook/agent-tools.ts`: `aurelia_read` maps an area to a hook call through `CALLS`, passes the optional id, masks the result with `stringifyHidden` and answers `activations needs an id.` when the id is missing. `deps.hooks` is the whole hook object (`install.ts:1148`).
- `install.ts:1087` `getEnhancedDISnapshot(componentKey)` returns `{ version, dependencies, held, containerHierarchy, availableServices }` for Aurelia 2 and the Aurelia 1 equivalent (`di-snapshot.ts` `extractV1DISnapshot`); an unknown key gives `null`. Each dependency carries `answeredBy` (container owner and lifetime) and `shadowed`.
- `install.ts:1097` `getDefinition(componentKey)` returns `DefinitionInfo` (`definition.ts`) on both versions, `null` for an unknown key.
- `component-info.ts:252` sets `declaredIn` on the result of `getComponentByKey` only for projected content (Aurelia 2); the tree parent is the declaring component in every other case.

## Verify first

1. Confirm `getEnhancedDISnapshot` and `getDefinition` still exist with those names and return `null` for an unknown id; if either is renamed, use the new name, no wrapper.
2. Check what `availableServices` holds on the Aurelia 2 fixture's `app`: if the masked `dependencies` result is over about 50 KB, leave `availableServices` out (`{ ...snapshot, availableServices: undefined }`) and record the bytes this costs; otherwise return the snapshot as is.
3. Measure `build/hook.js` after the change. Stop rule: if it is above 249,400 (less than 400 free), keep `dependencies` (the more valuable: the panel's richest read an agent cannot get otherwise), remove `definition`, and record its measured cost in the backlog "Round 71". No `natives.ts` aliasing is needed at the estimate (844 free after both).

## Decisions

**D1 Areas, not tools.** `dependencies` and `definition` join `AREAS` and `CALLS`. Value per byte: one map entry each against a tool object with name, description, schema and execute.

**D2 Id check.** The `activations` check covers the three id-only areas with one test and one message (`${area} needs an id.`).

**D3 Definition join.** `definition` returns `{ ...getDefinition(id), declaredIn }` with `declaredIn` from `getComponentByKey(id)?.declaredIn` (absent when the tree parent declared it). An unknown id returns an error naming the id, the same text as `aurelia_component_state` (`No component with id … Call aurelia_component_tree for ids.`) when the hook call returns `null`; this applies to `dependencies` too.

**D4 Masking.** Both go through the existing `mask`; the DI snapshot's instance previews then show `[hidden]` under hidden keys.

**D5 Aurelia 1.** Both areas work on Aurelia 1 (the hook calls already do); `declaredIn` never appears there, as in the inspector.

## Byte budget

`build/hook.js` 248,757 at HEAD, bar 249,800. Prototype of D1-D3 (without the unknown-id error): 248,956 (+199). Expected with the error text: about 250. Stop at 249,400 (Verify first 3). `hook-plugins.js` 14,632 of 16,000 and the pre-hook 3,714 of 3,840 do not change.

## Risks

- `getComponentByKey` reads the whole controller info to get `declaredIn`; it runs only when an agent asks, so no cost while idle.
- A large DI snapshot reaches the agent as one result; Verify first 2 bounds it.
