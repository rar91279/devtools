# Design

## Context

HEAD `44e6b4e` (names binding, lines not). No `@computed` in `src`; `computed` is exported by `@aurelia/runtime` 2.0.0-rc.2 (`computed-decorators`), available through `aurelia`. Arrays mutated in place: Timeline `items.push(...added)` and `evict`; Store `records.push` and `records.splice(1, overflow)`; Messaging replaces `messages` (`[...fresh, ...messages].slice`). Property list: `property-list.html` `repeat.for="row of rows"` (unkeyed); `rows` builds a new `PropertyListRow` per property on every read; `flattenProperties` (`format.ts`) gives `path`; `formatPath(prefix, path)` gives the dotted text. Inspector: `errors` appended with `[...this.errors, ...own]`; `errorItems` returns `[...this.errors].reverse().map(...)`; hook `errors.ts` capacity 200. CLAUDE.md: Aurelia observes only what a template expression touches; getters must read their state themselves.

## Decisions

**D1 Computed list getters.** `@computed({ deps: [...] })` (or the rc.2 equivalent signature; the first task pins it with a unit test) on each list getter, naming every input: Messaging `messageRows` (`messages`, `filter`, `regex`, `showFramework`), `entries` (snapshot fields it reads), `treeItems` (`entries`, `expanded`, `filter`, `showFramework`, selection); Timeline `visibleItems` (`items.length`, `items`, `filter`, `regex`, `layerOn`), `chips` (`layerOn`, `items.length`); Store `rows` (`records.length`, `records`, `filter`, `regex`), `marks` (`records.length`, `selectedIndex`, `currentIndex`). The exact list for each comes from reading the getter body in the first task. An in-place mutated array is listed with `.length`; a dependency that cannot be listed cleanly (an input read through a method) leaves that getter plain, and it is named here in the build notes.

**D2 Framework names once.** `isFrameworkEntry` reads `frameworkNames: Set<string>`, built when the snapshot is set, instead of `apps.find` per entry.

**D3 Keyed property rows.** `key` on `PropertyListRow` = `formatPath('', row.path)` (group rows keep their range name, so keys stay unique). `rows` keeps a `Map<key, PropertyListRow>` from the previous build and returns the same object when its `PropertyRow` object and its flags (expanded, editing, depth, last) are unchanged. Template: `repeat.for="row of rows; key: key"`.

**D4 Errors.** `errors` is stored newest first; an append does `this.errors = [...own.reverse(), ...this.errors].slice(0, ERROR_CAP)` with `ERROR_CAP = 200`; `errorItems` maps without copy-and-reverse; the hook's first read is reversed once.

## Measurement

Before and after (RC1 QA method where timed): (M1) DOM nodes added per second in the property list with the fixture counter ticking every 100 ms (`?soak`), `MutationObserver` in the panel target, over 10 s; (M2) Timeline filter typing time with 5000 rows (type 5 characters, time to the last render, median of 7); (M3) recording cost, 500 counter clicks with the panel open on Timeline.

## Risks

- Medium: an incomplete dependency list shows a stale list. One failing unit test per dependency per getter is written first; a missing dependency fails a test.
- Keyed rows must not keep a stale editor: editing state is part of the reuse check.
