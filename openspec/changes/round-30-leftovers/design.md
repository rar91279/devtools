# Design

## Context

HEAD `8cc1a3a6` (names binding, lines not). `inspector-view.ts` `componentChanged` (:458) resets `isMoreOpen` (:465) on every change; `filterOwnerKey` (:459-460) compares the new key with the previous one. `tree-view.ts` `flatten`: label match `matcher.find(item.label)` (:242), badge match `searchable(badges, matcher)` (:243), match parts only for the label (:257-259, `tree-view.html:33`). `components-tab.ts` `badgesOf` (:88-) pushes the `registered-name` badge (:90) and tests `starred.has(node.name)` (:91). `devtools-shell.ts` `selectedStarred` (:586), `toggleStar` (:591-598). `store-tab.ts` `onPageNavigated` (:600) sets `storeName = null` (:607); `refresh` asks `getStoreSnapshot(this.storeName ?? undefined)` (:548); `apply` (:587) takes `snapshot.store` (:590); `pageRows` hides earlier rows of another store (:338-339). `store.adoc:7`. `vite.config.mjs` mode `hook` :37-40, `wrapHook` :21-29; `tests/hook-build.spec.ts` bar 270 000.

## Decisions

**D1 Menu (a).** `componentChanged` closes More actions only when the component key differs from the previous one, using the same comparison as the property filter (read the previous key before `filterOwnerKey` is updated). Nothing else in `componentChanged` changes.

**D2 Registered-name mark (b).** `TreeRow` gains `badgeMatch?: { before: string; match: string; after: string }`, set only when the label has no hit and the `registered-name` badge text has one (`matcher.find(badge.text)`). The template renders that badge with the three parts and a `<mark>` (same element and class the label uses); other badges render as today. No change to which rows match.

**D3 Star key (c).** One exported helper `starKeyOf(node: { name: string; tag?: string })` returns `${tag} (${name})` when `tag` is set, else `name`. `badgesOf`, `selectedStarred`, `toggleStar` and its announcement use it; the inspector's star title reads the same label. Stored stars are names, which keep matching plain rows. ASK USER default: a star on "person-card (user-card)" belongs to that tag; stars saved before keep meaning the plain name.

**D4 Store across a reload (d).** `onPageNavigated` keeps the chosen name in `wantedStore` before clearing `storeName`; `refresh` asks `getStoreSnapshot(this.storeName ?? this.wantedStore ?? undefined)`; `apply` clears `wantedStore` once a snapshot arrived. If the new page has no store of that name the hook answers with its default store as today. `selectStore` sets `wantedStore` too. ASK USER default: yes.

**D5 Alt text (e).** `store.adoc:7` alt text adds "and Copy as test in the action detail" (the image shows the button since round 30).

**D6 keepNames (f).** Remove `esbuild: { keepNames: true }` from mode `hook`; keep `wrapHook` (it still guards against esbuild helpers landing as page globals, and the size check asserts that). First task: grep `src/hook` for `.name` and `toString()` reads and confirm each reads a page or Aurelia object, not a hook-own function or class; record the list here. The release-packaging requirement drops "while keeping function and class names". New byte bar: measured size plus 10%, in `tests/hook-build.spec.ts`. ASK USER default: drop.

No `types.ts` change; architecture §4 contracts unchanged; `architecture.md` §3.2 build line loses "with `keepNames`".

## Measurement

(f) on both fixtures, before (`8cc1a3a6`) and after, same hour: `hook.js` bytes; install time (`HOOK_MEASURE=1`, median of 7 fresh pages); page JS heap after install and a forced collection (median of 7); recording cost by the RC1 method (500 counter clicks, median of 7, two runs) idle, Timeline, Profiler recording. Done when bytes, install time and page heap drop and nothing else rises beyond noise. (a)-(e): not recording paths.

## Results

(f) `hook.js` 245 374 to 227 025 bytes (-18.3 KB, -7.5%); byte bar 249 800 (`e2e/tests/hook-size.spec.ts`, size plus 10%). Same hour, median of 7, two runs each (before `8cc1a3a6` build / after): install v2 22.7, 23.2 / 20.6, 20.5 ms; v1 22.8, 22.8 / 21.6, 20.9 ms. Page heap after install and a collection: v2 5.02 / 4.84 MB, v1 4.46 / 4.28 MB (every sample equal). Recording cost, 500 counter clicks, before / after: v2 idle 5.3, 9.5 / 5.0, 4.8 ms, Timeline 8.0, 17.3 / 8.1, 9.4 ms, Profiler 8.1, 6.2 / 5.6, 5.3 ms; v1 idle 6.3, 4.1 / 4.7, 5.5 ms, Timeline 15.1, 12.1 / 11.3, 12.5 ms, Profiler 6.7, 5.1 / 4.4, 6.9 ms: within run noise. Reload and profile to first activity v2 1050, 1061 / 1063, 1058 ms; v1 1047 / 1035, 1064 ms. Bytes, install time and page heap drop; nothing rises beyond noise.

## Findings

(f) `.name` and `toString()` reads in `src/hook`, each reading a page or Aurelia object, none a hook-own function or class: `component-info.ts:262` (definition name), :359 (bindable), :470 (controller constructor); `component-extras.ts:44` (view-model hook source), :53 (lifecycle hook class); `console-refs.ts:27` (`EvalError` name of a thrown error); `debug-values.ts:299` (value constructor); `definition.ts:9-12` (resource names); `di-snapshot.ts:192-193`, :237 (registered value and resolved instance constructors); `di.ts:28`, :46, :69 (DI keys, constructors); `expression.ts:9-328` (AST nodes, value converters, binding behaviours, `candidate.toString()` of page values); `install.ts:938` (AST); `message-log.ts:54-56` (the kernel's subscribeOnce wrapper, page code); `messaging.ts:151` (subscriber callbacks); `plugins/dialog.ts:9` (dialog component type); `profiler.ts:342` (own span label from a component name); `reactivity.ts`, `router.ts:52`, :95, `router-v1.ts:54`, `services.ts:92-106` (keys, states, route config); `updates.ts:236` (binding expression); `leaks.ts`, `plugins.ts`, `property-watch.ts` read record or row fields named `name`. No test asserts a hook-own name: the hook e2e groups pass on the build without `keepNames` (see tasks 1.4).
