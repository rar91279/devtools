## Context
- P8: `property-list.html:47-56` renders one text field; `convertEditedValue` and `commitEdit` handle booleans; blur commits.
- P9: `base.css:342` (`export`, arrow up) and `:347` (`import`, arrow down). Chrome's own sources: `import.svg` points up out of the tray and is used for load, `download.svg` points down and is used for saving. Used in `profiler-tab.html:51,58`, `timeline-tab.html:49,52` and `state-notice.html:16`.
- P12: the row label is `node.tag ?? node.name` (`components-tab.ts:159`). `ComponentNode` has no host tag for an attribute. The parent row gives a wrong answer for plain elements such as `<a>`, so the hook must say it. architecture.md section 4: `ComponentNode` gets one optional field, for example `hostTag?: string`, in `src/shared/types.ts`; no other new type.

## Verify first
- P12: measure the field in `build/hook.js`. Over 150 bytes: stop and report. Check `controller.host.localName` (v2) and `container.element.localName` (v1) for attributes on plain elements, components and containerless hosts.
- P12: check every reader of the label: stars (`starKeyOf`), breadcrumb, palette, search, selection path. Stars and the name path keep using the name.
- P8: a click on the checkbox blurs the text field, which commits today. Write that test first.

## Decisions
- P8: the checkbox writes at once and closes the editor, like Enter. Typing `true` or `false`, Enter and Escape work as before. Tab goes from the field to the checkbox without a commit in between.
- P9: swap only the two path drawings, not the names or labels.
- P12: only custom attributes, never template controllers. Without a host tag the row keeps its name.

## Column headers (user request, 2026-12-24)

One value, `--col-gap` on `:root` in `column-handle.css`, is the gap of every list with column handles and places the divider in the middle of it. It goes from 4 px (8 px in the Timeline and the ranked list) to 12 px. Table cells bring their own padding; plugin tables with handles now have it on both sides.

Clear space in the header between the 1 px divider and the label before and after it, worked out from the styles (QA measures it in the real panel):

| Header | Before | After |
|---|---|---|
| Resources, Services, Store, Messaging, Router | 2 / 1 px | 6 / 5 px |
| Timeline, Profiler ranked list | 4 / 3 px | 6 / 5 px |
| i18n Keys and Missing, start edge | 6 / 1 px | 6 / 9 px |
| i18n Keys and Missing, end edge of Key | the line crossed the next label | 10 / 5 px |
| Profiler waterfall, first time mark | 2 px after | 8 px after |
| Memory | 10 / 5 px | unchanged |
| Profiler compare table | 8 / 7 px | unchanged |

Labels and values start on one line: header cells sized in `ch` now take the font of their rows (Resources count, Services Registration, Store Changes), the Timeline header has the 2 px of the rows' layer stripe, and a long service name or path no longer narrows the other columns of its row. The service name keeps 40 % of the row, at most 96 px, so in a narrow list the Registration column shrinks instead of the name.

12 px and not 16: the Timeline has four gaps, and at 400 px its name column needs the room.

"In use" is true for all four groups: rendered instances of elements and attributes, bindings for converters and behaviors. The column id stays `count`, so saved widths and hidden columns are kept.

## As built
- P8: the field and the checkbox are one editor; the blur of one commits only when the focus goes elsewhere. Enter on the checkbox commits the text of the field.
- P9: checked at the source (`front_end/Images/src/import.svg` and `download.svg`; the Network panel uses them for Import HAR and Export HAR, the Performance panel `import` for Load).
- P12: 125 hook bytes. The hook reads `controller.host` (v2) and `container.element` (v1). An Aurelia 1 attribute on a component without a host element sits on a comment, so its row keeps the plain name. In a tree under 320 px the word badge "attribute" is hidden, because the brackets say it.
- P12: a search for `counter` now also finds `counter[highlight]`, because search matches the shown text.

## Noise review
P8 shows nothing before editing. P9 adds nothing. P12 makes attribute rows a few letters longer; the name gives way last.

## Risks
Tests and screenshots that expect the plain attribute name in the tree must follow.
