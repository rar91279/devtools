## Context

Read on HEAD `388bff47`. Bytes: `build/hook.js` 254,360 of 260,000 (round 85 total about +5,600), `hook-plugins.js` 16,707, pre-hook 3,714.

At HEAD:
- `src/hook/property-watch.ts:139-153` `mark`/`annotate`: `row.watchable = !!subscribable(observers?.[row.name])`, `row.watchReason = notObserved(name)`; called for Bindables and Properties (`component-info.ts:249`) and Computed rows (`install.ts:1066`, `:1076`). `watchReason` is not shown anywhere.
- Aurelia 2 (`@aurelia/runtime` 2.0.0-rc.2, `ObserverLocator.createObserver`): a getter with a configurable descriptor gets a `ComputedObserver`; a non-configurable one gets `dirtyChecker.createProperty(obj, key)`. `DirtyChecker.tracked` is a public array of `DirtyCheckProperty { obj, key }`; a property enters it only while it has subscribers.
- Aurelia 1 (`aurelia-binding`): a getter without `@computedFrom` read by a binding is a `DirtyCheckProperty { obj, propertyName }` in `DirtyChecker.tracked` (`checkDelay` 120 ms); the observer is also cached in `__observers__[name]`.
- Reactivity rows come from `buildDataFlow` (`reactivity.ts:574`), on demand while the section is expanded.

## Verify first

1. Does a v2 `SetterObserver` stay in `$observers` after the last binding that read it unbinds? If yes, "has an observer" is not "observed": check the subscriber count the observer exposes (v2 `subs.count` or the record's `count`, v1 `hasSubscribers()`), without calling anything that adds a subscriber. Use what exists on both versions; write the outcome in the first commit body.
2. How to reach the dirty checker without creating it: v2 `container.has(IDirtyChecker, true)` then `get`, or the instance a `DirtyCheckProperty` in `$observers` points to; v1 `container.hasResolver(DirtyChecker, true)` or the cached observer's `dirtyChecker`. Never `get` an unregistered key (it would auto-register).
3. Which property names survive a production build of `@aurelia/runtime` (`tracked`, `obj`, `key` are public; `_dirtyChecker` is internal and may be mangled). Use public names only.
4. Is `ComputedObserver` for a getter in `$observers` before any binding reads it? (Computed rows already avoid running unobserved getters, `component-inspector` "Unobserved getters do not run".)

## Decisions

**D1 Data.** `annotate` adds `observe?: 'none' | 'dirty'` per row: `'dirty'` when the row's (obj, key) is in the dirty checker's `tracked` list, `'none'` when no subscribed observer exists (Verify first 1), absent when observed. `watchable` stays as it is. Only depth-0 rows and Computed rows; nested rows keep today's behavior.

**D2 Mark.** In `property-list`, a row with `observe` gets class `not-observed` on its name: a dotted underline in `--text-muted`, no new word, no colour change of the value. The title (on the name, also in the row's accessible description):
- none: "Not observed: changing <name> does not update the view. Bind it directly, make it @observable, or @watch it. Reads inside a method called from the template are not tracked."
- unread (a bindable or @observable field whose observer has no subscriber; its change callback still runs, so the @observable advice would be wrong): "Not read by this component's view: changing <name> runs its change callback, if it has one, but updates nothing here."
- dirty, v1: "Dirty-checked: Aurelia re-reads <name> every 120 ms. Add @computedFrom('a', 'b') so it updates only when they change."
- dirty, v2: "Dirty-checked: Aurelia cannot observe <name> (its getter is not configurable) and re-reads it on a timer."

**D3 Which rows.** Every depth-0 Bindables, Properties and Computed row without a subscribed observer gets the mark. The main case, a field read only inside a method the template calls (`${getTotal()}` reading `total`), has no observer at all, so a rule that marks only fields a binding reads would miss it; the mark is quiet enough to sit on internal fields too. The UX expert checks the v2 fixture's `app` and `user-card` with every row marked and may narrow it (for example: not on `$`- or `_`-prefixed names); the outcome goes in the commit body. ASK USER 2 records the choice.

**D4 Reactivity.** `buildDataFlow` sets `observe` on each chain the same way (D1); the row name gets the same mark and title. A dirty-checked getter row is G4's (`reactivity-getter-rows`); a chain property read by the template but not observed is the main case here.

**D5 Never create.** No `getObserver`, no `observerLocator` call, no getter run. Unit tests assert that `$observers` / `__observers__` and `tracked` are unchanged after a read.

## Noise pass (UX expert)

Inspector Properties, Bindables, Computed and Reactivity: no new word, count or button; the mark is a dotted underline with a title. Empty means hidden: an observed property looks as today. The Elements and Sources panes use the same inspector, so they get the same mark.

## Not done

- Array index and `Map` writes that bypass observation cannot be seen from a snapshot; the title's last sentence covers the method case only.
- No mark on nested object rows (their observers are on the nested object; a later round can extend `annotateNested`).
