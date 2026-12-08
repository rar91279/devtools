# Design

## Context

HEAD `44e6b4e` (names binding, lines not). No `@computed` in `src`; `computed` is exported by `@aurelia/runtime` 2.0.0-rc.2 (`computed-decorators`), available through `aurelia`. Arrays mutated in place: Timeline `items.push(...added)` and `evict`; Store `records.push` and `records.splice(1, overflow)`; Messaging replaces `messages` (`[...fresh, ...messages].slice`). Property list: `property-list.html` `repeat.for="row of rows"` (unkeyed); `rows` builds a new `PropertyListRow` per property on every read; `flattenProperties` (`format.ts`) gives `path`; `formatPath(prefix, path)` gives the dotted text. Inspector: `errors` appended with `[...this.errors, ...own]`; `errorItems` returns `[...this.errors].reverse().map(...)`; hook `errors.ts` capacity 200. CLAUDE.md: Aurelia observes only what a template expression touches; getters must read their state themselves.

## Decisions

**D1 Computed list getters.** `@computed({ deps: [...] })` (or the rc.2 equivalent signature; the first task pins it with a unit test) on each list getter, naming every input: Messaging `messageRows` (`messages`, `filter`, `regex`, `showFramework`), `entries` (snapshot fields it reads), `treeItems` (`entries`, `expanded`, `filter`, `showFramework`, selection); Timeline `visibleItems` (`items.length`, `items`, `filter`, `regex`, `layerOn`), `chips` (`layerOn`, `items.length`); Store `rows` (`records.length`, `records`, `filter`, `regex`), `marks` (`records.length`, `selectedIndex`, `currentIndex`). The exact list for each comes from reading the getter body in the first task. An in-place mutated array is listed with `.length`; a dependency that cannot be listed cleanly (an input read through a method) leaves that getter plain, and it is named here in the build notes.

**D2 Framework names once.** `isFrameworkEntry` reads `frameworkNames: Set<string>`, built when the snapshot is set, instead of `apps.find` per entry.

**D3 Keyed property rows.** `key` on `PropertyListRow` = `formatPath('', row.path)` (group rows keep their range name, so keys stay unique). `rows` keeps a `Map<key, PropertyListRow>` from the previous build and returns the same object when its `PropertyRow` object and its flags (expanded, editing, depth, last) are unchanged. Template: `repeat.for="row of rows; key: key"`.

**D4 Errors.** `errors` is stored newest first; an append does `this.errors = [...own.reverse(), ...this.errors].slice(0, ERROR_CAP)` with `ERROR_CAP = 200`; `errorItems` maps without copy-and-reverse; the hook's first read is reversed once.

## Build notes

- **D1 as built.** rc.2 has `computed({ deps, flush, deep })`, exported from `aurelia`; string deps are parsed as expressions, so `items.length` and `layerOn['event-bus']` work. A getter with deps gets a controlled observer: the getter runs on the raw view model (no proxy) and the observer's cached value is what every reader gets while a binding is subscribed. Nested getters already read a cached value before this change (Aurelia's own computed observer caches template-bound getters); the real cost was the proxy, which gave every listed item an observer for each field the getter read and re-ran the getter when any of them changed. The tests therefore check that those fields get no observer, and every dependency is covered by a test that fails without it.
- Inputs as read from the bodies: `treeItems` reads snapshot, growth and showFramework (no filter, expansion or selection). Added: Messaging `selectedMessage` (messages, selectedSeq) and Store `selected` (records, records.length, selectedIndex), which searched the whole list through the proxy. No list getter is left plain.
- Flush: Messaging lists and both selection getters use `flush: 'sync'`, because methods read them right after changing an input (`applySnapshot` reads `entries`, `select` reads `selected`); Timeline and Store lists keep the default async flush, so a batch of pushes and the evict or trim after it recompute once. Their methods read them only on user input.
- **D2 as built.** `frameworkIds`, a computed `Set` of framework channel ids per snapshot; `isFrameworkEntry` is one `has`.
- **D3 as built (changed).** No `key:` on the repeat. A keyed repeat keeps the first item it saw for a key, so a changed row handed in as a new object under the same key would keep showing its old value. The unkeyed repeat already keeps the view of an item it has seen before (it matches by object), so `rows` hands back the previous row object, looked up by its `Property`, when every field is the same (path and marked texts compared by value); the changed row is a new object and gets a new view. The lookup map is `@nowrap`, so the getter does not watch its own cache.
- **D4 as built.** `errors` is gone: `errorItems` holds the display rows, built once per error, newest first, capped at `ERROR_CAP = 200`; the count in the header reads `errorItems.length`.

## Measurement

Before and after (RC1 QA method where timed): (M1) DOM nodes added per second in the property list with the fixture counter ticking every 100 ms (`?soak`), `MutationObserver` in the panel target, over 10 s; (M2) Timeline filter typing time with 5000 rows (type 5 characters, time to the last render, median of 7); (M3) recording cost, 500 counter clicks with the panel open on Timeline.

## Risks

- Medium: an incomplete dependency list shows a stale list. One failing unit test per dependency per getter is written first; a missing dependency fails a test.
- Keyed rows must not keep a stale editor: editing state is part of the reuse check.
