# Design

## Context

HEAD `6ef4acb` (product code as `bc19273`; names binding, lines not). rc.2 keeps hidden views in public fields: `If.ifView`/`elseView`/`view` with `cache` true by default (`runtime-html/src/resources/template-controllers/if.ts:28-38`, :96-102), `Case.view` (`switch.ts:289`), the promise branches' `view` (`promise.ts:181`, :234, :288). The v2 walk enumerates these fields (`tree.ts` `viewsOf` :17-28) and drops them through `isActive` (:13, `walk` :46-55). Aurelia 1 `IfCore` keeps `view` with `showing = false` while `cache` is on (fixture `aurelia-templating-resources.js:215-276`); `leaks.ts:349` reaches that view (`isBound && behavior.liftsContent && viewModel.view`), `walkV1` (:228-236, `v1Views` :223) does not. `ComponentNode` (`types.ts:598-612`). Tree settings: Settings "Components tree", `PREF_TREE_HIDE` (`component-tree-ui` "Tree settings hide rows"). `install.ts:139` `shortcut:` stays.

## Decisions

**D1 Setting.** Checkbox "Show hidden (cached) components" as the fourth row of the panel's Settings "Components tree" group, off by default, stored as a boolean under `au-devtools.tree.cached` (`PREF_TREE_CACHED` in `preferences.ts`, `writePref`; kept across sessions; ASK USER default). **Components only** and the Hide object are unchanged. The Elements pane has no such setting and never shows cached rows.

**D2 Hook walk, Aurelia 1 first.** The tree snapshot call takes an option `{ cached: true }`, passed only when the setting is on. `walkV1` with the flag: for a controller whose view-model lifts content, is bound, has `showing === false` and keeps `view`, it walks that view's controllers and yields them with `inactive: true`, parented to the template controller. `cache` false leaves `view` null, so nothing is yielded. Then Aurelia 2: `walk` with the flag yields controllers that fail `isActive` and are reached through `viewsOf` of an active template controller, with `inactive: true`, and their descendants too (never walked twice: the `seen` set). Without the flag both walks are as today. `collectIds` (the ids walk), tree-changed and the leak and Memory paths never pass the flag.

**D3 Node and row.** `ComponentNode` gains `inactive?: true`. `badgesOf` adds a badge with the word "cached"; the row gets `className` `inactive` (muted text, the same muted token as other secondary rows, both themes) and its `aria-label` ends ", cached". Hide settings apply to cached rows as to others (children move up). No overlay on hover, no Reveal, no double-click open.

**D4 Inspector.** Selecting a cached row loads the inspector as usual (the controller is still reachable by id in the WeakRef registry; a missing id gives the existing "gone" path); with `inactive` the header shows the note "Hidden by <controller name>: shows again when its condition is true" (`if`; `switch`: "when its case matches"; `promise`: "when the promise settles that way"), Reveal in Elements and highlight are hidden, and the property list is read-only (no edit, no Add item, no Delete). Panel only.

**D5 Qualifier.** `is:cached` matches rows with the "cached" badge, in the same one-pass parser as the round 28 qualifiers. With the setting off it matches nothing and says nothing extra.

## Build notes

- **Keepers by name.** The cached walk reads views only of `if`, `case`, `default-case`, `pending`, `then` and `catch`: rc.2 `Repeat` keeps removed views in `_oldViews` after a reconcile, and those never show again.
- **`cache: false` in Aurelia 2.** rc.2 `If` still holds its last `ifView` with `cache` false (it creates a new view on the next show), so an `if` whose view-model has `cache === false` is not read. The fixture's `leaky-panel` showed this in the e2e.
- **Inspecting by id.** The hook's id lookup refuses an inactive controller (Aurelia 2) or one whose host is off the page (Aurelia 1). It now accepts the ids the last cached tree read listed; a read without the option clears them, so with the setting off nothing changes.
- **Open in Sources stays.** Only Reveal in Elements (header button and narrow menu item) is removed for a cached component; Open in Sources and Open in editor still open the class, and their titles no longer say "Component was detached".
- **Debug host option.** `getComponentTreeV2` on the debug host takes the hook's own `{ cached: true }` object, so the docs bridge, which forwards arguments as they are, gets cached rows too.
- **Note wording.** `else` (Aurelia 1): "the if condition is false"; `default-case`: "no case matches"; `pending`: "the promise is pending again"; any other keeper: "Hidden by <name>."

## Risks

The tree walk is shared by many features; the flag is off by default and only the snapshot pull passes it, so with the setting off the snapshot is byte-equal to today's (unit-pinned). That rc.2 `Case` and promise-branch views fail `isActive` while kept is read from source; the unit tests use stubs with those field shapes and the e2e covers `if` on both fixtures.

## Measurement

Tree read time on `?many=1000` (panel, real DevTools, median of 7 after two warm-ups, three runs) with the setting off (within noise of the starting commit) and on. Not a recording path.
