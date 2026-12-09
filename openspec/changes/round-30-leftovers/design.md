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

## Findings
