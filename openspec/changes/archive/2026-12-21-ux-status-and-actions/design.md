## Context

Read on HEAD `e90e8071`. Bytes (built): `build/hook.js` 254,206 of 260,000, `hook-plugins.js` 16,707, pre-hook 3,714. Everything here is panel-side.

At HEAD (all still open):
- Status bar: `panel-app.html:115-120` renders each `statusItems` entry as its own `.status-item`. `components-tab.ts:954-957` returns one string joined with " · " and counts attributes from `scopedCounts` (template controllers included); `messaging-tab.ts:558-561` counts `channel` entries only; `resources-tab.ts:198-200` one count; `store-tab.ts:415-419` counts all records; `router-tab.ts:507` label `History ${n}`.
- `.open-actions` (`src/sidebar/styles/base.css:380`) is always visible; Timeline stack frames show the editor glyph always.
- Resources detail has only `nav-action kind="sources"` (`resources-tab.html:54`); leak rows the same (`leak-check.html:33`). Services has `noClassReason` (`services-tab.ts:501-510`).
- `validation-tab.html:42` "Select ${selected.component} in Components"; `messaging-tab.html:203` "Select ${row.ownerName} in Components"; `messaging-tab.ts:1008`.
- `timeline-tab.html:49` Save is `disabled.bind="!items.length"`.

## Verify first

1. Re-grep each place; skip what is already true and say so in the commit body.
2. Check how the Components tree counts kinds (`KindCounts`): confirm a template controller node has its own kind (`template-controller`) so the attribute count can leave it out without hook change. If the tree does not tell them apart, drop the attribute item instead of counting wrong (rule 1.3 allows it) and say so.
3. Check that the Router hooks hover rule (round 70) is one selector that `.open-actions` and the stack frames can join, so 1.5 is a selector list change.
4. Check that the editor target for a class (`open-in-editor` with a component/class name, used by Services "Editor") also takes a resource or leak row name; if a row has no class the panel can resolve, the pair is disabled with the reason.

## Decisions

**D1 One fact per item.** `statusItems` returns separate strings; the panel's dividers do the rest. No item reads 0 (hidden instead), except the main count of a tab, which says "0 resources" as today.

**D2 Store count.** The actions item counts rows after the last reload marker; "N before reload" counts the rows before it, only while there are any.

**D3 Hover rule reuse.** 1.5 adds selectors to the existing Router hooks rule; no new rule. Keyboard users get the glyphs through `:focus-within`.

**D4 Pair or reason.** Sources and Editor appear together or not at all; with no class both are disabled and titled with the reason (the `noClassReason` text). Editor follows the Settings editor preference as everywhere (stub editor in tests; never a real IDE).

**D5 Label rule.** Visible text "Select in Components"; the title carries the name. The `aria-label` stays the visible text plus the name ("Select counter in Components") so screen readers keep the name.

## Not done

- Status bar for tabs not named by 1.4 (Overview, Services, Timeline, Profiler, Memory, i18n, Validation, Plugins): already one fact per item at HEAD.
- Optional folding of runtime stack frames by function name (3.31 second half): Timeline small findings, a later round.
