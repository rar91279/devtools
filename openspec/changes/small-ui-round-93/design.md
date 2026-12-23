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

## Noise review
P8 shows nothing before editing. P9 adds nothing. P12 makes attribute rows a few letters longer; the name gives way last.

## Risks
Tests and screenshots that expect the plain attribute name in the tree must follow.
