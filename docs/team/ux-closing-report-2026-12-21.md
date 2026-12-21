# UX closing report, 2026-12-21

What became of the 114 findings in `tab-review-2026-12-21.md` (top 15 = 2.1-2.15, consistency rules = 1.1-1.13, per-tab findings = 3.1-3.86) after the UX rounds 77-84. Round 85 was merged into round 84.

Totals: 108 built (3.31 only its first half), 2 not built with a reason (3.32, 3.81), 1 waits for the round 84 QA (3.86), 3 were already true at HEAD (3.27, 3.55, 3.83). Six built findings have a part that took a default instead of what the review said (2.14, 2.15, 3.9, 3.16, 3.36, 3.82). The user can still change those. "Left for the user" lists these six plus 3.31, 3.32 and 3.81, which were only half built or not built.

Change names are OpenSpec changes. Rounds 77-83 are archived under `openspec/changes/archive/2026-12-21-<name>`. Round 84 is under `openspec/changes/<name>` until QA passes.

## Consistency rules (1.1-1.13)

All built in round 81. The per-tab findings each rule covers are listed under their tab below.

| # | Rule | Round | Change |
|---|---|---|---|
| 1.1 | Empty sections | 81 | `ux-empty-and-counts` |
| 1.2 | Counts in words | 81 | `ux-empty-and-counts` |
| 1.3 | Section counts match the rows | 81 | `ux-empty-and-counts` (rows), `ux-status-and-actions` (status bar) |
| 1.4 | One fact per status bar item | 81 | `ux-status-and-actions` |
| 1.5 | Open-action glyphs on hover or focus | 81 | `ux-status-and-actions` |
| 1.6 | Sources and Editor as a pair | 81 | `ux-status-and-actions` |
| 1.7 | Enter into the detail, Esc back | 81 | `ux-keyboard-and-roles` |
| 1.8 | listbox/option and `<button aria-expanded>` | 81 | `ux-keyboard-and-roles` |
| 1.9 | Toggle chips only for multi-select | 81 | `ux-keyboard-and-roles` (button look fixed in round 82, `round-81-followups`) |
| 1.10 | Detail header | 81 | `ux-keyboard-and-roles` |
| 1.11 | "Select in Components" | 81 | `ux-status-and-actions` |
| 1.12 | Save hidden with no results | 81 | `ux-status-and-actions` |
| 1.13 | Framework-accurate words (with Q5: Registration, DOM event) | 81, 82 | `ux-framework-words`; "BUTTON.onclick" in round 82 `profiler-small-findings` (3.38) |

## Top 15 (2.1-2.15)

| # | Finding | State | Round | Change |
|---|---|---|---|---|
| 2.1 | Profiler hook rows name the component | built | 82 | `profiler-small-findings` |
| 2.2 | Template controller kind label | built | 81, 82 | `ux-framework-words`; fixed for every selection path in `round-81-followups` |
| 2.3 | Router older History row selects its route | built | 82, 83 | `router-history-and-header`; home route fixed in `round-82-followups` |
| 2.4 | Agent Timeline rows carry componentId and detail | built | 78 | `agent-timeline-recording` |
| 2.5 | Plugin API async result is an error | built | 82 | `plugin-async-result` |
| 2.6 | Profiler longest frame on the activity row | built | 82 | `profiler-small-findings` |
| 2.7 | Built-in template controller Properties | built, Q3 scope | 82 | `inspector-small-findings` (starts closed; Q3: it stays where it is) |
| 2.8 | Services Used by empty state | built | 81, 84 | `ux-empty-and-counts`; grouping 3.16 in `services-used-by-groups` |
| 2.9 | Agent tools set-up docs | built | 78 | `agent-guidance` |
| 2.10 | Overview error count once | built | 83 | `overview-errors-once` |
| 2.11 | Profiler "<0.1 ms" and the Compare colour threshold | built | 83, 84 | `profiler-ms-and-compare`; measured 0 reads "<0.1" in `round-83-followups` |
| 2.12 | Components `has:warnings` and one hint list | built | 83 | `components-search-and-toolbar` (Q7: warnings only while recording) |
| 2.13 | Inspector Internals glyphs on hover | built | 81 | `ux-status-and-actions` (rule 1.5) |
| 2.14 | Memory notes | built, default | 83 | `memory-notes`; no second "Record creations" button inside the note, the note names the toolbar button |
| 2.15 | Router Config without defaults | built, default | 83 | `router-config-defaults`; an app-wide `transitionPlan` still shows on every route |

## Per-tab findings (3.1-3.86)

| # | Tab | State | Round | Change or reason |
|---|---|---|---|---|
| 3.1 | Overview | built | 81 | `ux-empty-and-counts` |
| 3.2 | Components | built | 83 | `components-search-and-toolbar` |
| 3.3 | Components | built (Q4) | 81 | `ux-status-and-actions` |
| 3.4 | Components | built | 83 | `components-search-and-toolbar` |
| 3.5 | Components | built | 83 | `components-search-and-toolbar` |
| 3.6 | Components | built | 81 | `ux-status-and-actions` |
| 3.7 | Inspector | built | 82 | `inspector-small-findings` |
| 3.8 | Inspector | built | 81, 82 | `ux-keyboard-and-roles` (buttons), `inspector-small-findings` (detail) |
| 3.9 | Inspector | built, default | 82 | `controller-condition`; inspector rows only, no tree badge |
| 3.10 | Inspector | built | 81 | `ux-framework-words` |
| 3.11 | Inspector | built | 81 | `ux-empty-and-counts` |
| 3.12 | Inspector | built | 81 | `ux-empty-and-counts` |
| 3.13 | Inspector | built | 81 | `ux-empty-and-counts` |
| 3.14 | Inspector | built | 82 | `inspector-small-findings` |
| 3.15 | Inspector | built | 82 | `inspector-small-findings` |
| 3.16 | Services | built, default | 84 | `services-used-by-groups`; the group link selects the first instance |
| 3.17 | Services | built | 81 | `ux-framework-words` |
| 3.18 | Services | built (Q5) | 81 | `ux-framework-words` |
| 3.19 | Resources | built | 81 | `ux-empty-and-counts` |
| 3.20 | Resources | built | 84 | `resources-small-findings` |
| 3.21 | Resources | built | 81 | `ux-status-and-actions` |
| 3.22 | Resources | built | 81 | `ux-keyboard-and-roles` |
| 3.23 | Resources | built | 81 | `ux-status-and-actions` |
| 3.24 | Resources | built | 84 | `resources-small-findings` |
| 3.25 | Resources | built | 81 | `ux-status-and-actions` |
| 3.26 | Resources | built | 84 | `resources-small-findings` |
| 3.27 | Resources | true at HEAD | – | the badges already sit by the name, the count is pushed right |
| 3.28 | Timeline | built (Q5) | 81 | `ux-framework-words` |
| 3.29 | Timeline | built | 84 | `timeline-store-i18n-noise` |
| 3.30 | Timeline | built | 84 | `timeline-store-i18n-noise` |
| 3.31 | Timeline | half built | 81 | first half (glyphs on hover) in `ux-status-and-actions`; second half not built: optional in the finding, and bundled builds minify function names |
| 3.32 | Timeline | not built | – | the word comes from the hook and is shared with Router History; about 40 e2e lines and five requirements quote "page load" |
| 3.33 | Timeline | built | 81 | `ux-status-and-actions` |
| 3.34 | Profiler | built | 81 | `ux-framework-words` |
| 3.35 | Profiler | built | 81 | `ux-keyboard-and-roles` |
| 3.36 | Profiler | built, default | 82 | `profiler-small-findings`; Zoom out and Fit hide only at narrow width |
| 3.37 | Profiler | built | 81 | `ux-empty-and-counts` |
| 3.38 | Profiler | built | 82 | `profiler-small-findings` |
| 3.39 | Profiler | built | 82 | `profiler-small-findings` |
| 3.40 | Profiler | built | 81 | `ux-keyboard-and-roles` |
| 3.41 | Memory | built | 84 | `memory-small-findings` |
| 3.42 | Memory | built | 84 | `memory-small-findings` |
| 3.43 | Memory | built | 81 | `ux-empty-and-counts` |
| 3.44 | Memory | built | 81, 82 | `ux-keyboard-and-roles`; button look in `round-81-followups` |
| 3.45 | Memory | built | 84 | `memory-small-findings` |
| 3.46 | Memory | built | 84 | `memory-small-findings` |
| 3.47 | Memory | built | 81 | `ux-status-and-actions` |
| 3.48 | Router | built | 81 | `ux-keyboard-and-roles` |
| 3.49 | Router | built | 82, 83 | `router-history-and-header`; path width fixed in `round-82-followups` |
| 3.50 | Router | built | 81 | `ux-status-and-actions` |
| 3.51 | Store | built | 81 | `ux-empty-and-counts` |
| 3.52 | Store | built | 84 | `timeline-store-i18n-noise` |
| 3.53 | Store | built | 81 | `ux-status-and-actions` |
| 3.54 | Messaging | built | 84 | `messaging-and-plugins-rows` |
| 3.55 | Messaging | true at HEAD | 81 | came with rule 1.4 in `ux-status-and-actions`; nothing left for round 84 |
| 3.56 | Plugins | built | 84 | `messaging-and-plugins-rows` |
| 3.57 | Plugins | built | 84 | `messaging-and-plugins-rows` |
| 3.58 | Plugins | built | 84 | `messaging-and-plugins-rows` |
| 3.59 | i18n | built | 84 | `timeline-store-i18n-noise` |
| 3.60 | Validation | built | 81 | `ux-status-and-actions` |
| 3.61 | Palette | built | 84 | `settings-and-palette-words` |
| 3.62 | Palette | built | 84 | `settings-and-palette-words` |
| 3.63 | Settings | built | 84 | `settings-and-palette-words` |
| 3.64 | Settings | built | 84 | `settings-and-palette-words` (the buffer hint is a title, not a line) |
| 3.65 | Sources pane | built (Q2) | 77, 78 | `sources-pane-paused-this`; note width fixed in `round-77-followups` |
| 3.66 | Sources pane docs | built | 84 | `docs-start-and-plugin-api` (intro); the nav half was already true |
| 3.67 | Sources pane docs | built | 84 | `docs-start-and-plugin-api` |
| 3.68 | Elements pane | built | 84 | `onboarding-and-elements-pane` |
| 3.69 | Elements pane | built | 84 | `onboarding-and-elements-pane` |
| 3.70 | Elements pane | built, image open | 84 | `docs-start-and-plugin-api`; the round 84 QA shoots `elements-pane-narrow-dark.png` |
| 3.71 | Agent tools | built | 78 | `agent-timeline-recording` |
| 3.72 | Agent tools | built | 78 | `agent-guidance` |
| 3.73 | Agent tools | built | 78 | `agent-timeline-recording` |
| 3.74 | Agent tools | built | 78 | `agent-guidance` |
| 3.75 | Plugin API | built | 84 | `messaging-and-plugins-rows` |
| 3.76 | Plugin API | built | 84 | `docs-start-and-plugin-api` |
| 3.77 | Plugin API | built | 84 | `docs-start-and-plugin-api` |
| 3.78 | Plugin API | built | 84 | `docs-start-and-plugin-api` |
| 3.79 | Plugin API | built | 84 | `docs-start-and-plugin-api` (to `e2e/fixtures/README.md`) |
| 3.80 | Onboarding | built | 84 | `onboarding-and-elements-pane` |
| 3.81 | Onboarding | not built | – | user decision Q6: the name stays "AureliaDevTools" |
| 3.82 | Onboarding | built, default | 84 | `docs-start-and-plugin-api`; the reference moved to a new "Panel basics" page |
| 3.83 | Onboarding | true at HEAD | – | 720 px is the split pane, the right number; 900 px is the app switcher |
| 3.84 | Onboarding | built | 84 | `onboarding-and-elements-pane` |
| 3.85 | Onboarding | built | 84 | `onboarding-and-elements-pane` |
| 3.86 | Docs | waits for QA | 84 | the round 84 QA regenerates `router-history.png`, `messaging-subscribers.png` and `messaging-child-aggregator.png` |

## Left for the user

Six were built with a default (2.14, 2.15, 3.9, 3.16, 3.36, 3.82); 3.31, 3.32 and 3.81 were only half built or not built. One word from the user changes any of them.

- 2.14: no second "Record creations" button inside the creations note. Should there be one?
- 2.15 (round 83 review 2): an app-wide `transitionPlan` shows as a Config row on every route. Send it only when the route sets it? That costs a few hook bytes.
- 3.9: condition expressions show on the Inspector rows only, with no tree badge. A tree badge costs hook bytes on every tree read.
- 3.16: a grouped Used by row selects the first instance. Should it list every instance?
- 3.31 second half: fold Aurelia runtime frames by function name in bundled builds? Not built.
- 3.32: rename "page load /" to "Page loaded at /"? Not built.
- 3.36: hide Zoom out and Fit until zoomed at every width, not only narrow?
- 3.82: the panel reference moved to a new "Panel basics" page instead of staying in the user guide. Keep the separate page?
- 3.81 (Q6): already decided, the name stays. Listed only so it is not reopened by mistake.

Every built change also has a manual check in real Chrome, listed in the round checklists in `docs/team/roadmap.md`.
