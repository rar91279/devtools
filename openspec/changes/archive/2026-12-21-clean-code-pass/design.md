## Context

Audit on HEAD `2f81fe22` by the planner (2026-12-21), read-only:

- Duplicated windows (normalised lines, imports and bracket-only lines dropped): 8-line windows found 5 near-copies in all of `src/`, 5-line windows 26. Most are template attribute runs. The real ones: `src/hook/component-info.ts` (four copies of the bindable/property row builder, lines about 300-460), `src/hook/di-snapshot.ts` 68/82 (Aurelia 1 and 2 inject reads), `src/hook/profiler.ts` 276/418 (span wrapper), `src/hook/memory.ts` 28/50 (counter scaffold), `src/hook/component-info.ts` 36 and `src/sidebar/sidebar-debug-host.ts` 767 (`getDomPath`), `src/panel/tabs/messaging-tab.ts` 605 and `store-tab.ts` 560, `components-tab.ts` 1236 and `router-tab.ts` 729, `inspector-view.ts` 573/585.
- Unused exports in `src/` (exported, read by no other file): only the `Overlay` type in `src/hook/overlay.ts`, which tests import; kept.
- View-model members read once in all of `src/` (their definition): `componentTreeCount` (e2e reads it through `panel.eval`; kept), `isActiveSearchResult` (`component-search.ts:127`), `hasEnhancedDependencies` (`inspector-view.ts:1264`), `snapshotRows` (`inspector-view.ts:1358`, no reader at all), `isBindingExpanded` (1485), `isControllerExpanded` (1493), `isCopied` (`property-list.ts:267`), `totalCount` (`tree-view.ts:386`), `selectedKindLabel` (`devtools-shell.ts:417`).
- CSS classes no `.ts`/`.html` names: 57, nearly all built at run time (`col-hidden-${id}`, `layer-${layer}`, `wf-${kind}`, `flame-${kind}`, `overview-dot-${tone}`, `store-change-${kind}`, `extra-${kind}`); `.w3` is the `w3.org` URL in an SVG data URL. Truly unused: `.preview-val` (`base.css:65`).

## Verify first

1. For each of the eight members and `.preview-val`, grep `src`, `tests` and `e2e` (including template strings and `panel.eval` text) once more; keep any that a template or e2e reads and say so in the commit body.
2. Run the unit specs of the touched files at HEAD and note the counts; after the change the same specs pass with only the dead members' own cases removed.

## Decisions

**D1 Delete, do not keep for tests.** A getter or method that only a unit test reads tests itself, not the product. Its unit case goes; when the case checks something the template shows (for example a copied mark), it moves to that template-facing state instead.

**D2 One load starter.** `InspectorView` gets one private method that starts `loadEnhancedInfo()` and the six `void this.load…()` calls; `componentChanged()` and `binding()` call it. Same order, same calls.

**D3 Guard.** `tests/lean-source.spec.ts` scans the `.ts` view-models under `src/panel`, `src/sidebar` and `src/sources` like `tests/spacing.spec.ts` scans CSS: each class member (method, getter, field) that appears exactly once in `src/**/*.{ts,html}` and nowhere in `e2e/` fails, except Aurelia lifecycle names (`binding`, `bound`, `attaching`, `attached`, `detaching`, `detached`, `unbinding`, `created`, `hydrated`, `hydrating`, `dispose`, `loading`, `canLoad`, `unloading`, `canUnload`), `constructor` and `*Changed` callbacks. The failure names file and member. It reads files only, no DOM.

## Not merged

- `recordOrigins`, `openSite`, `openSiteInEditor` in `messaging-tab.ts` and `store-tab.ts`: three one-line methods each tab's template binds. A shared base class or mixin adds a layer for nine lines.
- `step` and `onSearchKeydown` in `components-tab.ts` and `router-tab.ts`: they already share `nextMatch`; the rest differs (row pick vs select, Escape focuses the tree on Router, Router returns a boolean for the template).
- The selection eval in `sidebar-debug-host.ts` (about 100 lines of page code, including a copy of `getDomPath`): moving it into the hook removes the copy but adds `hook.js` bytes on every inspected page, and its cost per selection was not seen as slow.
