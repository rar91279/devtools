## Context

The reference (user screenshot 3, Components inspector header, `inspector-view.html` `.header-actions`): `button.icon-btn.labelled` with a 12px SVG (`<>` Elements, `{}` Sources, pencil Editor) and `span.action-label` "Elements" / "Sources" / "Editor" (aria-hidden), aria-label "Reveal in Elements panel" / "Open in Sources" / "Open in editor", a title with the shortcut, `aria-disabled` when unavailable. Style: `.icon-btn` in `src/sidebar/styles/base.css` plus `.header-actions .icon-btn.labelled` in `inspector-header.css`; under 260px the header actions hide and the More menu carries them.

The odd one (screenshot 2): Messaging's `.messaging-actions` `button.text-btn` "Open in Sources" / "Open in editor" (bordered, background, full words).

## Every place (re-grep before editing)

| Place | File | Today | Becomes |
|---|---|---|---|
| Inspector header: Elements, Sources, Editor | `inspector-view.html` `.header-actions` | `icon-btn labelled` (reference) | `nav-action` labelled; visibility per surface from `surface-navigation-fixes` D3 |
| Inspector errors: Open in Sources, Open in editor per error | `inspector-view.html` `.error-entry` | `text-btn` | `nav-action` labelled |
| Lifecycle hook rows | `inspector-view.html` `.hook-action` | icon-only `icon-btn` | `nav-action` compact |
| Lifecycle hook class sub-rows | `inspector-view.html` | icon-only `icon-btn` | `nav-action` compact |
| Computed rows | `inspector-view.html` | icon-only `icon-btn` | `nav-action` compact |
| Template row (Definition) | `inspector-view.html` | icon-only `icon-btn` | `nav-action` labelled (the row has room) |
| Watch callback rows | `inspector-view.html` | icon-only `icon-btn` | `nav-action` compact |
| Template binding rows | `inspector-view.html` | icon-only `icon-btn` | `nav-action` compact |
| Slot content reveal | `inspector-view.html` `.slot-reveal` | icon-only `icon-btn` | `nav-action` compact, kind elements |
| Stack frames' editor button (Messaging, Timeline, Store origins) | `stack-trace.html` `.stack-editor` | `text-btn` | `nav-action` compact editor; the frame name link stays a link (it is the Sources action of that frame, as in DevTools' own stack traces) |
| Messaging detail | `messaging-tab.html` `.messaging-actions` | `text-btn` | `nav-action` labelled |
| Timeline detail: Reveal in Elements, Open in Sources, Open in editor | `timeline-tab.html` | `text-btn` | `nav-action` labelled |
| Router route detail, fallback Open in Sources | `router-tab.html` | `text-btn` | `nav-action` labelled |
| Services detail | `services-tab.html` | `text-btn` | `nav-action` labelled |
| Resources detail | `resources-tab.html` | `text-btn` | `nav-action` labelled |
| Profiler: script, code target, long-frame scripts | `profiler-tab.html` | `text-btn` | `nav-action` labelled |
| Leak check rows | `leak-check.html` | `text-btn` | `nav-action` labelled |
| Elements pane, Sources pane | same `inspector-view` | as the inspector | as the inspector |

Not changed: More menu entries (`more-item`, menus keep full words), `property-list`'s "Reveal in Elements" menu entry, the "Open in Aurelia panel" link, Data flow's listener name links and the same-named file choices (their text is the target), Plugins and Memory (no such action).

## Decisions

- **D1**: one containerless custom element `nav-action` (`src/sidebar/components/nav-action.ts|html`) with bindables `kind: 'elements' | 'sources' | 'editor'`, `subject` (optional name for the aria-label), `tip` (the title; default by kind), `disabled` (sets `aria-disabled`, stays focusable, per "Unavailable actions stay focusable"), `compact` (icon only), `shortcut` (`aria-keyshortcuts`), `action` (callback; containerless needs a callback rather than `click.trigger` on the host). The icon and the visible label come from `kind` only. aria-label: without `subject` "Reveal in Elements panel" / "Open in Sources" / "Open in editor"; with `subject` "Reveal <subject> in Elements" / "Open <subject> in Sources" / "Open <subject> in editor", the patterns the tests already use. Templates compute the subject and title in view-model getters where they are more than a property read (CLAUDE.md).
- **D2**: style: the `.icon-btn` base plus one rule `.nav-action` (today's `.header-actions .icon-btn.labelled`) in `src/sidebar/styles/` (a new `nav-action.css` imported by `sidebar-app.css` after `base.css`, or inside `base.css`; shared components never pair CSS). Spacing from `--space-*`, colours from tokens, DevTools-like. Groups of these buttons sit at the right end of their row in the shared `open-actions`. The labels collapse to icons in narrow containers (container query), as the header does.
- **D3**: a static unit test (`tests/nav-action-usage.spec.ts`) reads every `src/**/*.html` and fails when a `<button>` outside `nav-action.html` has the text or aria-label start "Open in Sources", "Open in editor", "Reveal in Elements", "Open … in Sources", "Open … in editor" or "Reveal … in Elements", except `role="menuitem"` entries and the file choices. It fails today (Messaging, Timeline, …).

## Risks

- e2e tests and helpers that find buttons by text ("Open in editor") break; they move to aria-labels in the same commit as the template.
- Messaging and Profiler detail toolbars get narrower buttons; check the docs screenshots by eye.

## Results

(filled in by the developer)
