## Context
Heads today: `timeline-detail-head` (Timeline, Problems), `i18n-detail-head`, `validation-detail-head`, `profiler-detail-heading`, the bars of Services, Resources, Messaging, Router and Store, and the inspector header.

## Verify first
- Which heads wrap today and why: "Event detail header" asks for the full title.
- Whether the inspector header can use the element or only its measures: it has the picker of the frame, the star and the breadcrumb.

## Decisions
- The name and an optional state are bindables, the actions a slot. No bindable is named like an Aurelia attribute.
- A long title wraps in Timeline and Problems and the bar grows with it; elsewhere it is cut, with the full text in the title.
- Timeline and Problems: `Caused by` in Details; Messaging: in "Published from"; the Store as today in "Dispatched from".
- The copies of the styles go in the same commit.

## Risks
- Focus goes to the detail with Enter; the element that takes it must stay the same.

## Results
**Verify first.**
- *Which heads wrap.* Before, the four bars with a name in the code font let the buttons wrap below the name; Timeline, Problems, Profiler and i18n wrapped the name itself. Now a head with a second line wraps its name, because the list cuts it and the row can be an error message of many lines. All others cut it, with the whole name as title.
- *The inspector header* takes only the measures (26 px, 8 px, the toolbar colour, a text line as high as the buttons). It has the star, the registered name, the Console reference, notes below the name and a menu that holds the buttons in a narrow pane, and the Elements and Sources panes use it too. It keeps the code font and the accent colour of the name.

**Built.** `detail-head` in `src/panel`, not in `src/sidebar/components`: only the panel uses it, and a shared component may not pair its own styles. Bindables: `heading`, `tip`, `state`, `stateTip`, `meta`; the actions are the slot. The host has no box of its own, so the bar sticks to the top of the whole pane. Eleven tabs use it, twelve heads; Plugins came along, it had a bar of its own too.

**Where it differs from the plan.**
- The Profiler also has a second line, so its name wraps as before. Its details stand on white below the bar, like in the other tabs.
- A head with a second line does not stay at the top while the details scroll: a long error message would cover the pane. Before, the bar with the buttons of Timeline and Problems stayed.
- Names are in the normal font in every tab; four tabs and i18n had the code font. One font keeps the name and the muted text on one line.
- Buttons with words that do not fit beside the name take a second line, so a bar can be higher than 26 px at 280 px.
- A cause without a stack makes the origin section open and close like one with a stack. While it has only the button *Record origins* there is nothing to close, so the cause always shows.
- Stack lines and the cause start on the same edge as the facts (`--space-3`), 4 px further left than before.
- The names "Message actions" and "Subscriber actions" of the two button groups in Messaging are gone; no other tab had one.

**Focus.** Enter in Timeline still goes to the first button of the details, in Services to the first section, in Problems and Resources to the details.

**Left.** The line under the flame graph in Memory and the details beside the Reactivity graph are not detail panes of a tab and keep their form.

**Bytes**, all unchanged: hook.js 258,939, hook-plugins.js 19,917, hook-agents.js 29,941, prehook.js 3,714.
