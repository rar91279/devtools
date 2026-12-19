## Context

Code read on HEAD `b7e3be11`.

- Overview (`overview-tab.html:12` `dl.facts`; `panel-app.css:387` `.facts { padding: var(--space-3) }`; `overview-tab.css` header and `.overview-bare`/`.overview-quiet` use `var(--space-4)`). `overview-tab.ts:91` `stores: stores.join(', ')`, shown as the Store button text. `overview-tab.ts:57` `PLUGIN_TABS` stores `{ id, label }` with labels equal to the keys; used once at line 207.
- Inspector Computed (`inspector-view.html:377` `.computed-kind` after the name or the setter row's `property-list`): getter-only rows end with the kind far right (`computed.png`: "get" at the actions, "get set" right after the value).
- Star: `inspector-view.ts:611` `starText` ☆/★ on the shared `star-btn`; both surfaces render the same component. I2 is done.
- Services (`services-tab.html:88-89` name and `selectedLifetime`; `services-tab.ts:481` lifetime · state; `:486` `registrationFacts` Origin, Key kind, Alias of, Count; `:246` `containerLabel`).
- Resources (`resources-tab.html:53` name only; `resources-tab.ts:41` the "n rendered"/"not rendered" text per kind; `:159` usage text).
- Router (`router-tab.ts:377-382` `routeFacts` keys `path`, `finalPath`, `component`, `title` go through `facts()` as labels).
- Profiler narrow (`profiler-tab.css:250` `min(var(--split-start, 40%), calc(var(--row) * 3))` under `@container (max-width: 480px)`; `split-pane.ts:89` always sets `--split-start` inline; stacked default ratio 0.4).

## Verify first

1. I2: open both surfaces' unit fixtures (or read `inspector-view.html` and the panel and sidebar shells) and confirm the star is the one `star-btn` with ☆/★; if a second star control exists, put I2 back into item 3.
2. Services S1: list which registrations end up with only the Key kind fact and no "Registered in" (expected: most app classes in their own container); if that is every app registration, keep the rule anyway (it is what the review asked).
3. Profiler: confirm `split-pane` is the only place setting `--split-start` and that no other `split-pane` user reads `ratios.horizontal` before the size is known; record which other tabs use `split-pane` (they must not change).

## Decisions

**D1 Overview inset (O2).** `.overview-tab .facts { padding-inline: var(--space-4); }` in `overview-tab.css` (panel-only file). No shared rule change.

**D2 Store fact (O3).** `stores` becomes `${plural(n, 'store')} · ${names}` ("1 store · default"). The dt stays "Store"; the button title stays.

**D3 Computed kind (I1).** One place for both: the kind follows the name or the value with `margin-right: auto` so the row actions keep the right end. CSS in the shared `inspector-internals.css`; no markup change unless the getter-only row needs the kind inside the same flex group.

**D4 Services header (S1/S2).** `selectedLifetime` (rename only if lint asks) joins lifetime, state, the key kind when it is the only Registration fact and there is no Registered in list, and `in <containerLabel>`, with " · ". The Registration section shows only when it has more than that one fact or a Registered in list. Example: "singleton · created · class · in Root container". The text stays one ellipsized line.

**D5 Resources header (R1).** A muted summary after the name, the same look as Services' `services-lifetime-state`: the kind word ("custom element", "custom attribute", "value converter", "binding behavior", as the tree groups name them, singular) and, for elements and attributes, the existing rendered text ("2 rendered", "not rendered"). No count for converters and behaviours in the header (the Used in section has it).

**D6 Router labels (RT2).** `routeFacts` keys "Path", "Final path", "Component", "Title". Params, Query params and Data keep the app's own keys.

**D7 PLUGIN_TABS (C).** `const PLUGIN_TABS: Record<string, string> = { i18n: 'i18n', Validation: 'validation' }`; the link title uses the plugin name ("Show i18n in the i18n tab"), and Plugins otherwise. Same output as today.

**D8 Profiler narrow list (C).** `split-pane` gets `@bindable stackedStart` (px, default none). When set and no stacked ratio is stored, the stacked start size is that many px (clamped as today); Enter and double-click restore it; a drag stores a ratio as today, so the user's size wins and is remembered. The Profiler passes 3 rows (`--row` is 20 px: 60 plus the list header if it has one, measured). The CSS cap in `profiler-tab.css:250` goes, so dragging makes the list taller and `aria-valuenow` reports the real size. Side effect accepted: the Profiler's stacked default is 3 rows at every stacked width (below 720 px), not only below 480 px. Other `split-pane` users do not set it and do not change.

Stop rule for D8: if it needs more than about 25 changed lines in `split-pane.ts` or changes another tab's split, revert it and leave the known limit recorded (backlog "Round 69", group B, P1).

## Copy

- Overview: "1 store · default", "2 stores · default, cart".
- Services: "singleton · created · in Root container", "singleton · not created yet · class · in Root container".
- Resources: "custom element · 2 rendered", "custom attribute · not rendered", "value converter".
- Router: "Path", "Final path", "Component", "Title".

## Results

(filled in by the Developer: Verify first outcomes, D8 kept or reverted)

Group B (task 2, round 70 item 3):
- Verify 1: one star control, `star-btn` with ☆/★ in `inspector-view`, shared by both surfaces. I2 stays dropped.
- Verify 2: on the v2 fixture every app registration held by one container (`AuthService`, `ApiClient`, `IAppConfig`) has only the Key kind fact, so it loses its Registration section; framework rows (Origin), aliases, counted rows and `ScopedCounter` (Registered in) keep it. Rule kept as asked.
- D1-D6 built as designed; no hook bytes. The getter-only row's value no longer grows (`.computed-row > .property-value { flex: 0 1 auto }`), and the kind carries `margin-right: auto`.
- The deltas for overview-tab, component-inspector, services-tab, resources-tab and panel-router-tab are synced into `openspec/specs`; profiler-tab-ui and split-pane wait for task 3.2.

Group C (task 3, round 70 item 4):
- Verify 3: `split-pane` is the only place setting `--split-start` (inline style); the Profiler's 480 px rule was the only CSS reading it besides `split-pane.css`. Other `split-pane` users (Components, i18n, Messaging, Plugins, Resources, Router, Services, Store, Timeline, Validation) set no stacked start and keep the 0.40 ratio.
- D7 built: `PLUGIN_TABS` maps name to tab id; titles unchanged.
- D8 kept (16 changed lines in `split-pane.ts`). Beyond the design, while stacked the minimum size is the smaller of `minStart` and the stacked start size, because the Profiler's `min-start` of 160 px would otherwise clamp 60 px up to 160 (8 rows). Home goes to 3 rows. Enter stores an empty value, which reads back as "no stacked size".

## Risks

- e2e selectors that read the Router `path` label, the Overview Store text or the Services header text break: update them (written, not run).
- The Services header gets long in a narrow panel: it is already one ellipsized line with the full text as its title.
