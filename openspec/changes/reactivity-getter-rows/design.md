## Context

Read on HEAD `388bff47`. Bytes: `build/hook.js` 254,360 of 260,000, `hook-plugins.js` 16,707, pre-hook 3,714.

At HEAD (`src/hook/reactivity.ts`): `isPlainProperty` (`:110`) keeps a key when it is not a method and has no getter or has a setter; v2's observed getter is an instance accessor with get and set (`ObserverLocator.getComputedObserver` `rtDef(obj, key, { get, set })`), so it passes; v1 getters are get-only and fail. `reactsOf` (`:123`) adds `{ kind: 'getter', label: 'get <name>' }` from the getter observer's reads (v2) or `get.dependencies` (v1 `@computedFrom`, raw list or parsed `ComputedExpression`). `memberSource` already finds the class getter behind v2's accessor.

## Verify first

1. On the v2 fixture, does `counter.doubled` have a row today and is it labelled "property"? (reactivity.png says yes.) Confirm with a unit fake shaped like the runtime (`$observers.doubled` a `ComputedObserver`, instance accessor with `getObserver`).
2. On v1, which `user-card` getters does a binding read; does `rootsOf` already put them in `own`? (Then only the `isPlainProperty` filter keeps them out.)
3. A getter that reads another getter (`a` → `get b` → `get c`): does v2's `obs` list the inner getter's observer (so `reads` names `b`)?

## Decisions

**D1** `DataFlowChain` gains `getter?: true` and `reads?: string[]`. v2: the getter observer in `$observers[name]` (`isGetterObserver`), `reads` = keys of its `readsOf` on the view-model. v1: a get-only descriptor with `dependencies` (raw or parsed, as `reactsOf` reads them), `reads` = their root names; a v1 getter with no dependencies is dirty-checked and gets `reads: []` (its G1 mark says why).

**D2** The own-key filter keeps getters that `own` holds (a binding, watcher or getter reads them); methods and `$`-names stay out. Getter rows come after plain properties, before foreign paths.

**D3** UI: the row's kind word is "getter" (`property-kind` class as today, same colour). "Comes from" for a getter lists one hop per `reads` name, "reads <name>", a button that goes to that row like "Hops select components" (same component, so it expands and focuses the row, announcing "Showing <name>"). A getter with `reads: []` shows no Comes from (no "none" text).

**D4** In Reacts here, "get <name>" goes to the getter's row when the list has one (title "Show the <name> row"); otherwise it keeps "Open <name> in Sources". Open in Sources for a getter row stays on the row's own Sources action if it has one; the developer checks there is still a way to open the getter's source from the row (if not, the getter row's name gets the existing "Open <name> in Sources" button the Reacts entry had).

**D5** On demand only: all of this runs in `buildDataFlow`, which runs only while Reactivity is expanded.

## Noise pass (UX expert)

No new section, column or count. One word changes ("property" to "getter") on getter rows; "Comes from" appears on getter rows only when they read something; Reacts here entries change what they do, not how they look.

## Not done

- A drawn graph view (boxes and edges): the list carries the same edges; drop unless users ask after this.
- Getters of other objects (a service's getter read by the template): their keys are foreign paths, unchanged.
