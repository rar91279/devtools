## Context

Read on HEAD `d3d6bc93`. Bytes: `build/hook.js` 254,451, `hook-plugins.js` 16,707, pre-hook 3,714.

- `messaging-tab.html:197-206` Received by row: label, `row.site` text, kind, a "Select in Components" `link-btn` with the owner in its label, a compact Sources `nav-action`. `deliveredRows` (`messaging-tab.ts:655-665`). Subscribers rows (`:309-311`): label, kinds, owner.
- `src/hook/plugins/dialog.ts`: v1 columns Component, Lock, Order; v2 Component, Modal, Lock, Order; empty: a row `{ label: 'No open dialogs', value: '' }`; `closeAction` always carries `choices`.
- `plugins-tab.ts:65-77` `statusItems` counts `rows` (panels plus own-tab links, `builtIn: true`); `plugins-tab.html:18` shows "built-in".
- `src/hook/plugins.ts:164` returns silently when `api !== 2` or `id`/`label` is missing.

## Verify first

1. Read `<plugin-content>` and the "Empty plugin result" rule: a result `{ summary, sections: [] }` must show the summary, not "<label> has nothing to show yet.". If it falls into the empty branch, the dialog keeps one section with the summary instead (no change to the shared rule).
2. Check that an action without `choices` renders as a plain button that calls `onAction(id, undefined)`; the hook then closes the last (topmost) dialog.
3. Build the hook before and after: record `hook.js` bytes in the commit body (limit +150 for this change).
4. Grep `e2e/` for `'Order'`, `'No open dialogs'`, `/\d+\. fixture-dialog/`, `'built-in'`, `/\d+ panels?/` and the Received-by site text shapes.

## Decisions

**D1** Received by row: `label`, kinds, owner `link-btn` (text `<ownerName>`, title "Select <owner> in Components. Subscribed while <owner>'s lifecycle ran."), compact Sources with title "Open <label> in Sources (<site>)". `site` is shown as muted text only without `src`.

**D2** Dialog table: columns Component, State (v2: `[modal && 'modal', lock && 'locked'].filter(Boolean).join(', ')`; v1: `lock ? 'locked' : ''`). No Order.

**D3** `closeAction`: `choices` and `value` only when two or more dialogs are open; `onAction` with no value closes the topmost.

**D4** No dialog open: `{ summary: 'No dialog is open.', sections: [] }` (or the fallback from Verify first 1).

**D5** Plugins tab: link rows render "own tab" in the count slot; `statusItems` counts `panels.length`.

**D6** `register` warns once per ignored event: `console.warn('[Aurelia DevTools] plugin ignored: needs api: 2, id and label')` with the given id when there is one. Uses the hook's saved `console` reference if the hook keeps one (check `src/hook/natives.ts`).

## Noise check (UX expert)

Received by loses a repeated button word and the site text; Dialogs loses a column and a one-item picker; the empty state is one sentence. Nothing new is always visible.

## Not done

- 3.55: true at HEAD.
