## Context

Read on HEAD `a4a9c47e`. Bytes: `build/hook.js` 254,451 (unchanged by this change).

At HEAD (all open):
- `components-tab.ts:165` `QUALIFIERS` has `is:starred`, `is:cached`, `is:activating`, `has:errors`, `is:updated`; the warnings badge (`:119`, `className: 'count warnings'`) has no qualifier.
- Hints: `components-tab.html:9` (title, lists `sort:updates`), `components-tab.ts:1108` (unknown, lists it), `:1113` (no match, does not).
- `components-tab.html:25` `.tree-expand` always rendered.
- `components-tab.html:77-82` breadcrumb ends with the selected node as `aria-current` span.
- `components-tab.ts:139` badge text `(${node.name})`; `inspector-view.html:9` header `(${component.name})`.
- `src/sidebar/preferences.ts:129` `starKeyOf` uses the same parentheses as a storage key: not touched.

## Verify first

1. Unit: `parseTreeQuery('has:warnings')` gives the qualifier and a row with the warnings badge matches; fails at HEAD.
2. Grep `e2e/`, `e2e/docs/` and `tests/` for `aria-current` on crumbs, `.crumb` counts, "(user-card)", "(role-chip)" and the hint texts.
3. Check whether Aurelia 1 Definition "Registered resources" text comes from the panel or the hook; change it only if it is panel-side (0 hook bytes), else leave it and say so.

## Decisions

**D1 One hint list.** `const HINT = [...Object.keys(QUALIFIERS), 'sort:updates', 'file:<path>', '-word']`; the three messages join it. The title keeps "for most updated first" out (the word says it).

**D2 Q7 line.** When the query includes `has:warnings` and nothing matches, the no-match line ends "Warnings are counted only while the Timeline records them." No other new text.

**D3 Expand toggle.** `if.bind="!sortByUpdates"` (the getter the flat list already uses, or one reading the parsed query).

**D4 Breadcrumb.** `breadcrumb` drops its last entry; every crumb is a button followed by "›"; the nav is not rendered when empty. The `aria-current` crumb goes; the header carries the name.

**D5 Registered name.** "as <name>" in the tree badge text and the inspector header; badge `word` and title unchanged.

## Not done

- No warnings capture outside Timeline recording (Q7).
- No new chip or menu for qualifiers.
