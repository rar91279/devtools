# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>`.

## 1. Fixture and measurement

- [x] 1.1 Add `many-items` (`count` bindable, renders `count` `many-item` elements, each with an `if.bind="true"` child span) to `e2e/fixtures/aurelia-app/src/components/`, register it in `main.ts`, render it from `app.html` only when `?many=<n>` is present. Check that the default tree e2e specs still pass.
- [x] 1.2 Write `e2e/tests/tree-virtualisation.spec.ts` with the "Large tree keeps the DOM small" scenario and a timing check (Refresh to first row visible ≤ 300 ms). It fails today on the row count.

## 2. Window (tree-view)

- [x] 2.1 Unit (`tests/tree-view.spec.ts`): 300 rows render plainly; 2,000 rows render ≤ viewport + 40 rows with two spacers of the right heights (fake scroller with a set `clientHeight` and row height); scrolling ten times rebuilds nothing (walk counter). Then cache the flat rows (D5) and add `windowRows`, spacers and the scroll-container lookup (D2-D4).
- [x] 2.2 Unit: the filter shrinks a 2,000-row tree below 300 and the tree switches to plain mode with the scroll position clamped.

## 3. Reaching rows and the tab stop

- [x] 3.1 Unit: `scrollToRow` sets `scrollTop` for a far row and renders it; End focuses the last row; type-ahead to a far row; `hoverId` on a far row scrolls it. Then implement D6 and switch `focusRow`, `reveal`, `hoverIdChanged`.
- [x] 3.2 Unit: with the tabbable row outside the window, `.tree-body` has `tabindex="0"` and focusing it focuses the row; with it inside, the body has no tabindex (D7).
- [x] 3.3 Replace `rowElement(id)?.scrollIntoView` in `components-tab.ts` and `router-tab.ts` with `treeView.scrollToRow(id)`; existing tab unit tests stay green.

## 4. E2E, docs, build

- [x] 4.1 Finish the e2e: End, Find component `many-item-999` + Enter, picker on the last item, "Hide template controllers" with `?many=1000`.
- [x] 4.2 Sync `openspec/specs/component-tree-ui/spec.md`; `docs/user-guide.md` and `docs/antora/.../components.adoc`: one sentence that large trees render only the rows in view; remove "virtualisation is out of scope" from `docs/team/architecture.md` §6.
- [x] 4.3 `bun test`, `bun run lint`, the touched e2e specs and `bun run build` green.
