## Context

Round 44 built `nav-action` (`src/sidebar/components/nav-action.ts|html`): `<button class="icon-btn nav-action nav-<kind>">` with a 12px stroke SVG and a `.action-label`; its look comes from `.icon-btn` (borderless, `--text-muted`, hover `--bg-hover`) plus `.nav-action:not(.compact)` in `src/sidebar/styles/base.css` (auto width, `--space-2` gap, `--size-ui`). Every other action is `.text-btn` (base.css: 20px high, 1px `--divider` border, `--bg` background, `--text` colour), restyled again in a few tab CSS files (`profiler-tab.css` toolbar and view switch, `timeline-tab.css` toolbar and `.recording`, `router-tab.css` `navigate-go`, `sections.css` `.group > .text-btn`, `reactivity.css` errors, base.css `.nav-choices`).

Inventory read at HEAD `38fd0d1b` by a script over `src/**/*.html` (every `<button …>…</button>`): 221 buttons. 119 become the action look, 1 is `nav-action` itself, 101 are exceptions E1-E7.

Architecture contracts (`docs/team/architecture.md` section 4): untouched; no `types.ts` additions, no hook or eval change.

## Goals / Non-Goals

Goals: one look for every action button on the panel, the Elements pane and the Sources pane; an icon for every action; no per-tab CSS for buttons; a guard so new buttons follow.

Non-goals: new actions, label changes beyond dropping glyphs, the menu items' look, the tab strip, filter chips, hiding labels in narrow containers for these buttons (only `nav-action` does that, since its tooltip and aria-label carry the full name; a text button's label is its name).

## Decisions

### D1 Restyle `.text-btn`, icon from `data-icon`

The shared `.text-btn` rule becomes the `nav-action` look: `display: inline-flex; align-items: center; gap: var(--space-2); height: 20px; padding: 0 var(--space-3) 0 var(--space-2); border: 0; background: transparent; color: var(--text-muted); border-radius: var(--radius); font-size: var(--size-ui)`, hover `--bg-hover` and `--text`, `[aria-pressed="true"]` `--bg-selected` and `--text`, `:disabled` / `[aria-disabled="true"]` like `.icon-btn`. Its icon: `.text-btn[data-icon]::before { content: ""; width: 12px; height: 12px; flex: none; background: currentColor; mask: var(--icon) center / 12px no-repeat; }` and one `[data-icon="<name>"] { --icon: url("data:image/svg+xml,…") }` per icon, each a 16x16 stroke path with the `nav-action` stroke (1.3, round caps and joins). The rules live in base.css next to `.nav-action`, so they load with each surface's entry stylesheet (spec "Shared component styles load with each surface's entry stylesheet").

Why not a custom element (an `icon-action` sibling of `nav-action`): it would rewrite 119 buttons, their `click.trigger`, `disabled.bind`, `aria-pressed`, `ref` and the e2e locators for a look a CSS rule gives. The CSS mask keeps the DOM, adds no bindings or views (performance and memory over style), and `currentColor` follows hover, pressed and theme. Extension pages allow `data:` images (the MV3 CSP restricts scripts only).

Toggle icons bind the attribute: `data-icon.bind="recording ? 'stop' : 'record'"`, `data-icon.bind="paused ? 'resume' : 'pause'"` (names from the template's getter, no expression beyond a ternary).

The primary submit buttons (Publish, Dispatch, Apply, Run) keep the look and gain only the `run` icon; the Ctrl+Enter shortcut and focus order stay.

### D2 The icon set

One name per meaning, reused across tabs (41 names, plus `up` and `down` for the E5 search arrows): `close` (×: Cancel, Close…), `clear` (circle with slash: Clear, Clear counts, Clear errors), `clear-filter` (funnel with ×: Clear search, Clear filter), `refresh` (circular arrow: Refresh, Retry, Search again), `reload` (circular arrow over a page: Reload page, Reload and profile/record), `record` (filled dot), `stop` (filled square), `pause`, `resume` (triangle), `run` (triangle in a circle: Publish, Dispatch, Apply, Run), `start` (triangle), `next` (arrow right), `back` (arrow left), `check` (tick: Check, Check match), `select` (crosshair: Select in Components, Select parent, Show it, Follow again, names that select a component), `go-to` (arrow into a box: Show in Router/Timeline/Profiler/Services, Jump to state, Go, Use in Navigate, Show the frames…), `list` (three lines: Show instances, Show all, Show framework services, Show N more), `newest` (arrow down to a bar), `console` (`>_`: Log to console, Log payload), `copy` (two sheets), `export` (arrow out of a tray: Save, Export), `import` (arrow into a tray: Load, Import…, Open a saved profile), `compare` (two columns), `snapshot` (camera), `gc` (bin), `leak` (drop), `expand`, `collapse` (double chevrons), `zoom-in`, `zoom-out` (magnifier with + / −), `fit` (corner brackets), `limit` (sliders), `undo` (curved arrow: Restore), `editor` (the `nav-action` pencil: a file choice that opens the editor), `keyboard`, `folder` (Use this folder), `power` (Turn on), `branch` (fork: forced branch choices), `plugin` (puzzle piece: plugin actions), `waterfall`, `ranked` (bars). The paths live once in base.css; the design's table names the icon for each button.

### D3 Exceptions

- E1 disclosure header of a section or row (`section-header`, `definition-row`, `scope-toggle`, `flow-head`, `leak-kept-toggle`, `disclosure`): it is a heading with a triangle and a count, not an action; an icon would compete with the triangle.
- E2 items of an open menu (`more-item`): a menu is a list of text rows in DevTools; the trigger (⋯) is already in the icon look.
- E3 the tab strip (`tab`, `tab-more-btn`): tabs, not actions; DevTools tabs have no icons.
- E4 filter chips (`layer-chip`, `services-chip`, `wf-chip`): toggles that show their state with a check mark and a colour; they keep the chip look of DevTools filter bars.
- E5 inline controls of a text input or chip (`filter-regex`, `search-clear`, `store-pin-unpin`, the search ↑/↓ `icon-btn`s): they sit inside or against the field and must stay as small as DevTools' own; the ↑/↓ glyphs become the shared `up`/`down` mask icons but stay icon-only.
- E6 inline links or list entries inside text (`link-btn`, `crumb`, `history-item`, `router-path`, `computed-read`): they read as part of a sentence, a path or a list; an icon per entry would break the line.
- E7 already the borderless icon look (`tool-btn` icon-only in the toolbars, `row-action`, Star, ⋯ More actions): only their missing label differs, and the toolbars and rows have no room for labels (as `nav-action` compact).

No destructive confirm exists today (Clear acts at once and is undoable by recording again); if one is added it may keep a bordered look and must be added to the exception list with its reason.

### D4 The guard

`tests/nav-action-usage.spec.ts` gains a second test (same template walker): every `<button>` outside `nav-action.html` either has the class `text-btn` and a `data-icon` (static name from D2, or `data-icon.bind`), or has one of the exception classes of D3; and no CSS file under `src/` other than `src/sidebar/styles/base.css` sets `border` (other than `border: 0` / `none`) or `background` on a selector containing `.text-btn`. A `data-icon` name without a base.css rule fails too (read the names from base.css). The test lists the offenders by file and label.

### D5 Tests that match glyphs

Unit and e2e locators that include "⊘ ", "↻ " or "⌖ " (12 today: `grep -rn "⊘ Clear\|↻ Reload\|⌖ Select" e2e tests`) move to the plain label ("Clear", "Reload and profile", "Select in Components"); accessible names otherwise stay as they are.

## Risks / Trade-offs

- Muted text on a transparent button: `--text-muted` on `--bg` already passes AA (spec "Text contrast meets WCAG AA", used by `.icon-btn`); the contrast unit test covers it, both themes.
- Borderless buttons in a row of free text (notices, empty states) are less visible as buttons. The icon and the hover background mark them, as in DevTools; the docs screenshots are checked by eye.
- A CSS mask per button costs one decoded image per icon name, shared by every button with that name; no DOM nodes are added.

## Inventory

Every `<button>` in `src/**/*.html` at HEAD `38fd0d1b` (file:line, class without bound parts, visible label, plan). "action: <icon>" = `text-btn` with `data-icon="<icon>"` (D1, D2); E1-E7 = exception (D3). Re-grep line numbers before editing.

| Button | Class | Label | Plan |
|---|---|---|---|
| src/panel/panel-app.html:11 | tool-btn | (icon) | E7 already the borderless icon look (toolbar icon) |
| src/panel/panel-app.html:23 | tool-btn | (icon) | E7 already the borderless icon look (toolbar icon) |
| src/panel/panel-app.html:41 | text-btn | Cancel | action: close |
| src/panel/tabs/components-tab.html:5 | tool-btn clear-counts | Clear counts | action: clear |
| src/panel/tabs/components-tab.html:21 | icon-btn | ↑ | E5 inline control of the search input (glyph becomes the shared up/down icon) |
| src/panel/tabs/components-tab.html:24 | icon-btn | ↓ | E5 inline control of the search input (glyph becomes the shared up/down icon) |
| src/panel/tabs/components-tab.html:32 | tool-btn tree-expand | Expand all | action: expand |
| src/panel/tabs/components-tab.html:33 | tool-btn tree-expand | Collapse all | action: collapse |
| src/panel/tabs/components-tab.html:34 | layer-chip pending-only | ${activatingToggleText} | E4 filter chip (toggle with check mark) |
| src/panel/tabs/components-tab.html:47 | text-btn | Retry | action: refresh |
| src/panel/tabs/components-tab.html:52 | text-btn | Refresh | action: refresh |
| src/panel/tabs/components-tab.html:56 | text-btn | Clear search | action: clear-filter |
| src/panel/tabs/components-tab.html:60 | text-btn | Clear search | action: clear-filter |
| src/panel/tabs/components-tab.html:62 | text-btn | Show it | action: select |
| src/panel/tabs/components-tab.html:81 | crumb | ${node.name} | E6 inline link or list entry inside text |
| src/panel/tabs/components-tab.html:88 | text-btn | Select parent | action: select |
| src/panel/tabs/leak-check.html:9 | text-btn | Start | action: start |
| src/panel/tabs/leak-check.html:10 | text-btn | Next | action: next |
| src/panel/tabs/leak-check.html:11 | text-btn | Check | action: check |
| src/panel/tabs/leak-check.html:12 | text-btn | Cancel | action: close |
| src/panel/tabs/leak-check.html:20 | text-btn | Start again | action: start |
| src/panel/tabs/leak-check.html:33 | text-btn | Log to console | action: console |
| src/panel/tabs/leak-check.html:39 | section-header leak-kept-toggle | ${keptLabel} | E1 disclosure header of a section or row |
| src/panel/tabs/leak-check.html:52 | text-btn | Start again | action: start |
| src/panel/tabs/leak-check.html:53 | text-btn | Close | action: close |
| src/panel/tabs/memory-tab.html:4 | text-btn | Take snapshot | action: snapshot |
| src/panel/tabs/memory-tab.html:5 | text-btn | Collect garbage | action: gc |
| src/panel/tabs/memory-tab.html:6 | text-btn | ⊘ Clear | action: clear |
| src/panel/tabs/memory-tab.html:10 | text-btn memory-leak-btn | Check for leaks | action: leak |
| src/panel/tabs/memory-tab.html:17 | text-btn | Retry | action: refresh |
| src/panel/tabs/messaging-tab.html:11 | text-btn | ${pauseText} | action: pause / resume |
| src/panel/tabs/messaging-tab.html:16 | text-btn | ⊘ Clear | action: clear |
| src/panel/tabs/messaging-tab.html:34 | filter-regex | .* Regex | E5 inline control of a text input or chip |
| src/panel/tabs/messaging-tab.html:88 | filter-regex | .* Regex | E5 inline control of a text input or chip |
| src/panel/tabs/messaging-tab.html:102 | text-btn | Clear filter | action: clear-filter |
| src/panel/tabs/messaging-tab.html:127 | text-btn | Log payload | action: console |
| src/panel/tabs/messaging-tab.html:132 | text-btn | Copy JSON | action: copy |
| src/panel/tabs/messaging-tab.html:145 | text-btn | Record origins | action: record |
| src/panel/tabs/messaging-tab.html:171 | text-btn | Select in Components | action: select |
| src/panel/tabs/messaging-tab.html:179 | text-btn | Log to console | action: console |
| src/panel/tabs/messaging-tab.html:186 | text-btn messaging-dispatch | Dispatch | action: run |
| src/panel/tabs/messaging-tab.html:192 | text-btn | Publish… | action: run |
| src/panel/tabs/messaging-tab.html:225 | text-btn messaging-publish-send | Publish | action: run |
| src/panel/tabs/messaging-tab.html:226 | text-btn | Cancel | action: close |
| src/panel/tabs/profiler-tab.html:5 | text-btn record-btn | ${recording ? 'Stop' : 'Record'} | action: record / stop |
| src/panel/tabs/profiler-tab.html:14 | text-btn | ↻ Reload and profile | action: reload |
| src/panel/tabs/profiler-tab.html:23 | text-btn | Load | action: import |
| src/panel/tabs/profiler-tab.html:30 | text-btn | Compare… | action: compare |
| src/panel/tabs/profiler-tab.html:38 | text-btn | Save | action: export |
| src/panel/tabs/profiler-tab.html:45 | text-btn | Close profile | action: close |
| src/panel/tabs/profiler-tab.html:48 | text-btn | ⊘ Clear | action: clear |
| src/panel/tabs/profiler-tab.html:58 | text-btn | Waterfall | action: waterfall (pressed state) |
| src/panel/tabs/profiler-tab.html:59 | text-btn | Ranked | action: ranked (pressed state) |
| src/panel/tabs/profiler-tab.html:71 | text-btn | Retry | action: refresh |
| src/panel/tabs/profiler-tab.html:75 | text-btn | Close | action: close |
| src/panel/tabs/profiler-tab.html:79 | text-btn | Close comparison | action: close |
| src/panel/tabs/profiler-tab.html:219 | text-btn | Select in Components | action: select |
| src/panel/tabs/profiler-tab.html:225 | text-btn | Show instances | action: list |
| src/panel/tabs/profiler-tab.html:226 | text-btn | Show activity | action: go-to |
| src/panel/tabs/profiler-tab.html:227 | text-btn | Show in Timeline | action: go-to |
| src/panel/tabs/profiler-tab.html:228 | text-btn | Copy URL | action: copy |
| src/panel/tabs/profiler-waterfall.html:5 | layer-chip wf-chip wf- | ✓ ${entry.word} | E4 filter chip (toggle with check mark) |
| src/panel/tabs/profiler-waterfall.html:14 | text-btn | Zoom in | action: zoom-in |
| src/panel/tabs/profiler-waterfall.html:15 | text-btn | Zoom out | action: zoom-out |
| src/panel/tabs/profiler-waterfall.html:16 | text-btn | Fit | action: fit |
| src/panel/tabs/profiler-waterfall.html:41 | text-btn wf-more | Show ${moreCount} more | action: list |
| src/panel/tabs/resources-tab.html:15 | layer-chip | Framework | E4 filter chip (toggle with check mark) |
| src/panel/tabs/resources-tab.html:47 | text-btn resources-services-link | Show in Services | action: go-to |
| src/panel/tabs/resources-tab.html:56 | text-btn resources-used-link | ${use.name} | action: select |
| src/panel/tabs/router-tab.html:14 | router-path router-current | ${currentPath} | E6 inline link or list entry inside text |
| src/panel/tabs/router-tab.html:32 | text-btn navigate-go | Go | action: go-to |
| src/panel/tabs/router-tab.html:38 | text-btn navigate-test | Check match | action: check |
| src/panel/tabs/router-tab.html:52 | text-btn | ⊘ Clear | action: clear |
| src/panel/tabs/router-tab.html:77 | icon-btn | ↑ | E5 inline control of the search input (glyph becomes the shared up/down icon) |
| src/panel/tabs/router-tab.html:80 | icon-btn | ↓ | E5 inline control of the search input (glyph becomes the shared up/down icon) |
| src/panel/tabs/router-tab.html:89 | text-btn | Clear search | action: clear-filter |
| src/panel/tabs/router-tab.html:118 | text-btn | Select current route | action: select |
| src/panel/tabs/router-tab.html:119 | text-btn select-in-components | ⌖ Select in Components | action: select |
| src/panel/tabs/router-tab.html:129 | text-btn use-in-navigate | Use in Navigate | action: go-to |
| src/panel/tabs/router-tab.html:139 | section-header | Route | E1 disclosure header of a section or row |
| src/panel/tabs/router-tab.html:148 | section-header | Config | E1 disclosure header of a section or row |
| src/panel/tabs/router-tab.html:165 | section-header | Hooks ${hooksCount} | E1 disclosure header of a section or row |
| src/panel/tabs/router-tab.html:182 | section-header | ${part.title} ${part.properties.length} | E1 disclosure header of a section or row |
| src/panel/tabs/services-tab.html:17 | filter-regex | .* Regex | E5 inline control of a text input or chip |
| src/panel/tabs/services-tab.html:20 | layer-chip services-chip | ${chip.label} | E4 filter chip (toggle with check mark) |
| src/panel/tabs/services-tab.html:77 | text-btn | Show framework services | action: list |
| src/panel/tabs/services-tab.html:96 | section-header | Registration | E1 disclosure header of a section or row |
| src/panel/tabs/services-tab.html:105 | section-header | State ${stateCount} | E1 disclosure header of a section or row |
| src/panel/tabs/store-tab.html:20 | text-btn | Dispatch… | action: run |
| src/panel/tabs/store-tab.html:27 | text-btn store-pause | ${pauseText} | action: pause / resume |
| src/panel/tabs/store-tab.html:32 | text-btn | ⊘ Clear | action: clear |
| src/panel/tabs/store-tab.html:54 | filter-regex | .* Regex | E5 inline control of a text input or chip |
| src/panel/tabs/store-tab.html:59 | store-pin-unpin | × | E5 inline control of a text input or chip |
| src/panel/tabs/store-tab.html:84 | text-btn messaging-publish-send | Dispatch | action: run |
| src/panel/tabs/store-tab.html:85 | text-btn | Cancel | action: close |
| src/panel/tabs/store-tab.html:91 | text-btn | Reload page | action: reload |
| src/panel/tabs/store-tab.html:135 | text-btn | Export | action: export |
| src/panel/tabs/store-tab.html:140 | text-btn store-copy-test | Copy as test | action: copy |
| src/panel/tabs/store-tab.html:146 | text-btn | Import… | action: import |
| src/panel/tabs/store-tab.html:153 | text-btn | Show in Timeline | action: go-to |
| src/panel/tabs/store-tab.html:159 | text-btn store-jump | Jump to state | action: go-to |
| src/panel/tabs/store-tab.html:180 | text-btn messaging-publish-send | Apply | action: run |
| src/panel/tabs/store-tab.html:181 | text-btn | Cancel | action: close |
| src/panel/tabs/store-tab.html:187 | text-btn | Retry | action: refresh |
| src/panel/tabs/store-tab.html:190 | section-header | Changes | E1 disclosure header of a section or row |
| src/panel/tabs/store-tab.html:221 | section-header | Action payload | E1 disclosure header of a section or row |
| src/panel/tabs/store-tab.html:230 | section-header | Dispatched from | E1 disclosure header of a section or row |
| src/panel/tabs/store-tab.html:238 | text-btn | Record origins | action: record |
| src/panel/tabs/timeline-tab.html:6 | text-btn record-btn | ${recording ? 'Stop' : 'Record'} | action: record / stop |
| src/panel/tabs/timeline-tab.html:16 | text-btn | ↻ Reload and record | action: reload |
| src/panel/tabs/timeline-tab.html:25 | text-btn | ⊘ Clear | action: clear |
| src/panel/tabs/timeline-tab.html:44 | filter-regex | .* Regex | E5 inline control of a text input or chip |
| src/panel/tabs/timeline-tab.html:48 | layer-chip layer- | ✓ ${chip.text} | E4 filter chip (toggle with check mark) |
| src/panel/tabs/timeline-tab.html:58 | text-btn | Retry | action: refresh |
| src/panel/tabs/timeline-tab.html:68 | text-btn timeline-new | ${newText} | action: newest |
| src/panel/tabs/timeline-tab.html:95 | text-btn | Change limit | action: limit |
| src/panel/tabs/timeline-tab.html:100 | text-btn | Show all | action: list |
| src/panel/tabs/timeline-tab.html:104 | text-btn | Clear filter | action: clear-filter |
| src/panel/tabs/timeline-tab.html:113 | section-header | Event | E1 disclosure header of a section or row |
| src/panel/tabs/timeline-tab.html:120 | text-btn timeline-show-listeners | Show subscribers | action: go-to |
| src/panel/tabs/timeline-tab.html:121 | text-btn | Show in Router | action: go-to |
| src/panel/tabs/timeline-tab.html:122 | text-btn | Show in Profiler | action: go-to |
| src/panel/tabs/timeline-tab.html:135 | section-header | Payload | E1 disclosure header of a section or row |
| src/panel/tabs/timeline-tab.html:144 | section-header | Component | E1 disclosure header of a section or row |
| src/panel/tabs/timeline-tab.html:150 | link-btn timeline-component-link | ${componentTag} | E6 inline link or list entry inside text |
| src/sidebar/components/component-search.html:18 | search-clear | × | E5 inline control of a text input or chip |
| src/sidebar/components/inspector-view.html:11 | icon-btn star-btn | ${starText} | E7 already the borderless icon look |
| src/sidebar/components/inspector-view.html:23 | link-btn container-owner | ${component.declaredIn.name} | E6 inline link or list entry inside text |
| src/sidebar/components/inspector-view.html:37 | icon-btn | (icon) | E7 already the borderless icon look (⋯ menu trigger) |
| src/sidebar/components/inspector-view.html:50 | more-item narrow-only | Reveal in Elements panel | E2 item inside an open menu |
| src/sidebar/components/inspector-view.html:51 | more-item narrow-only | Open in Sources | E2 item inside an open menu |
| src/sidebar/components/inspector-view.html:52 | more-item narrow-only | Open in editor | E2 item inside an open menu |
| src/sidebar/components/inspector-view.html:53 | more-item | Open template in Sources | E2 item inside an open menu |
| src/sidebar/components/inspector-view.html:54 | more-item | Open template in editor | E2 item inside an open menu |
| src/sidebar/components/inspector-view.html:55 | more-item | Scroll into view | E2 item inside an open menu |
| src/sidebar/components/inspector-view.html:56 | more-item | Log to console | E2 item inside an open menu |
| src/sidebar/components/inspector-view.html:57 | more-item | Copy as JSON | E2 item inside an open menu |
| src/sidebar/components/inspector-view.html:58 | more-item | Show in Services | E2 item inside an open menu |
| src/sidebar/components/inspector-view.html:65 | text-btn | ${pendingActivation.waitingFor.name} | action: select |
| src/sidebar/components/inspector-view.html:79 | text-btn force-choice | ${choice.label} | action: branch (pressed state) |
| src/sidebar/components/inspector-view.html:85 | text-btn force-restore | Restore | action: undo |
| src/sidebar/components/inspector-view.html:95 | text-btn | ${choice.path} | action: editor |
| src/sidebar/components/inspector-view.html:98 | text-btn | Select parent | action: select |
| src/sidebar/components/inspector-view.html:116 | text-btn | Clear filter | action: clear-filter |
| src/sidebar/components/inspector-view.html:121 | section-header | Errors ${errorItems.length} | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:133 | text-btn | Clear errors | action: clear |
| src/sidebar/components/inspector-view.html:138 | section-header | Bindables ${bindablesWatched} watched ${bindable | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:150 | section-header | Properties ${propertiesWatched} watched ${proper | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:162 | section-header | Custom attributes ${attributesWatched} watched $ | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:177 | section-header | Repeat context ${filtered.context.count} | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:188 | section-header | Route | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:196 | text-btn route-show | Show in Router | action: go-to |
| src/sidebar/components/inspector-view.html:207 | section-header | Slots ${activeSlotCount}/${slotInfo.slots.length | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:224 | section-header | Updates | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:229 | text-btn | Turn on | action: power |
| src/sidebar/components/inspector-view.html:240 | section-header | ${plugin.label} plugin | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:257 | section-header | Internals Controller, lifecycle hooks, computed, | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:264 | section-header | Controller ${filtered.controller.count} | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:275 | section-header | Lifecycle hooks ${hookRows.length} | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:306 | section-header | Computed ${computedWatched} watched ${computedWa | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:317 | computed-read | (…) | E6 inline link or list entry inside text |
| src/sidebar/components/inspector-view.html:321 | row-action watch-action | (icon) | E7 already the borderless icon look (row action) |
| src/sidebar/components/inspector-view.html:324 | row-action watch-action | (icon) | E7 already the borderless icon look (row action) |
| src/sidebar/components/inspector-view.html:328 | row-action log-action | (icon) | E7 already the borderless icon look (row action) |
| src/sidebar/components/inspector-view.html:348 | section-header | Reactivity ${reactivityCount} | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:359 | flow-head | ${row.property} ${row.kind} ${row.mode} ${row.su | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:371 | link-btn flow-link | ${hop.text} | E6 inline link or list entry inside text |
| src/sidebar/components/inspector-view.html:383 | link-btn flow-listener | ${listener.label} | E6 inline link or list entry inside text |
| src/sidebar/components/inspector-view.html:392 | link-btn flow-link | ${hop.text} | E6 inline link or list entry inside text |
| src/sidebar/components/inspector-view.html:408 | section-header | Scope chain ${scopeFrames.length} | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:420 | scope-toggle | ${frame.label} | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:426 | link-btn scope-select | Select | E6 inline link or list entry inside text |
| src/sidebar/components/inspector-view.html:437 | section-header | Dependency injection ${enhancedDI.dependencies.l | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:451 | link-btn dep-link | ${dep.instanceName // dep.name} | E6 inline link or list entry inside text |
| src/sidebar/components/inspector-view.html:458 | link-btn container-owner | ${dep.answeredBy.ownerName} | E6 inline link or list entry inside text |
| src/sidebar/components/inspector-view.html:477 | link-btn container-owner | ${ancestor.ownerName // 'Root'} | E6 inline link or list entry inside text |
| src/sidebar/components/inspector-view.html:502 | section-header | Definition | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:519 | definition-row watches-toggle | Watches : ${watchRows.length} | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:536 | section-header | Template ${templateBindingsCount + templateContr | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:624 | section-header | Evaluate | E1 disclosure header of a section or row |
| src/sidebar/components/inspector-view.html:638 | run-btn | Run | action: run |
| src/sidebar/components/inspector-view.html:645 | text-btn log-expression-btn | Log to console | action: console |
| src/sidebar/components/inspector-view.html:647 | history-item | ${expr} | E6 inline link or list entry inside text |
| src/sidebar/components/nav-action.html:2 | - | ${spec.label} | done: nav-action (round 44) |
| src/sidebar/components/plugin-content.html:4 | text-btn | Retry | action: refresh |
| src/sidebar/components/plugin-content.html:25 | text-btn | ${action.label} | action: plugin |
| src/sidebar/components/property-list.html:12 | disclosure | (icon) | E1 disclosure triangle of a row |
| src/sidebar/components/property-list.html:45 | row-action | (icon) | E7 already the borderless icon look (row action) |
| src/sidebar/components/property-list.html:60 | row-action row-more | (icon) | E7 already the borderless icon look (row action) |
| src/sidebar/components/property-list.html:80 | more-item | Edit value | E2 item inside an open menu |
| src/sidebar/components/property-list.html:81 | more-item | Add item | E2 item inside an open menu |
| src/sidebar/components/property-list.html:82 | more-item | Add property | E2 item inside an open menu |
| src/sidebar/components/property-list.html:83 | more-item | Add entry | E2 item inside an open menu |
| src/sidebar/components/property-list.html:84 | more-item | Delete | E2 item inside an open menu |
| src/sidebar/components/property-list.html:85 | more-item | Log to console | E2 item inside an open menu |
| src/sidebar/components/property-list.html:86 | more-item | Pin in log | E2 item inside an open menu |
| src/sidebar/components/property-list.html:87 | more-item | Reveal in Elements | E2 item inside an open menu |
| src/sidebar/components/property-list.html:89 | more-item | Log changes to console | E2 item inside an open menu |
| src/sidebar/components/property-list.html:90 | more-item | Pause when it changes | E2 item inside an open menu |
| src/sidebar/components/property-list.html:101 | text-btn | Retry | action: refresh |
| src/sidebar/components/refresh-button.html:2 | text-btn refresh-btn | Refresh | action: refresh |
| src/sidebar/components/settings-page.html:5 | text-btn settings-back | Back | action: back |
| src/sidebar/components/settings-page.html:20 | text-btn settings-back | Back | action: back |
| src/sidebar/components/settings-page.html:45 | text-btn | Retry | action: refresh |
| src/sidebar/components/settings-page.html:114 | text-btn | Use this folder | action: folder |
| src/sidebar/components/settings-page.html:131 | text-btn | Search again | action: refresh |
| src/sidebar/components/settings-page.html:141 | text-btn | Keyboard shortcuts | action: keyboard |
| src/sidebar/components/stack-trace.html:5 | link-btn | ${frame.label} | E6 inline link or list entry inside text |
| src/sidebar/components/state-notice.html:9 | text-btn | Show the frames in the Aurelia panel | action: go-to |
| src/sidebar/components/state-notice.html:15 | text-btn | Reload page | action: reload |
| src/sidebar/components/state-notice.html:17 | text-btn notice-open-profile | Open a saved profile | action: import |
| src/sidebar/components/state-notice.html:21 | text-btn | Retry | action: refresh |
| src/sidebar/components/tab-bar.html:3 | tab | ${tab.label} | E3 tab strip |
| src/sidebar/components/tab-bar.html:16 | tab-more-btn | » | E3 tab strip |
| src/sidebar/components/tab-bar.html:26 | more-item | ${tab.label} | E2 item inside an open menu |
| src/sidebar/components/tree-view.html:26 | disclosure | (icon) | E1 disclosure triangle of a row |
| src/sidebar/sidebar-app.html:7 | tool-btn | (icon) | E7 already the borderless icon look (toolbar icon) |
| src/sidebar/sidebar-app.html:25 | tool-btn | (icon) | E7 already the borderless icon look (toolbar icon) |
| src/sidebar/sidebar-app.html:42 | text-btn | Follow again | action: select |
| src/sidebar/sidebar-app.html:47 | text-btn | Cancel | action: close |
| src/sources/sources-app.html:6 | tool-btn | (icon) | E7 already the borderless icon look (toolbar icon) |

Totals: 119 action, 1 `nav-action`, E1 37, E2 20, E3 2, E4 5, E5 11, E6 14, E7 12.

## Results

- Guard (`tests/nav-action-usage.spec.ts`, "action button look"): failed before the change on the action buttons and the four text-glyph search arrows, passes with 0 offenders after (its tag regex now reads quoted `>` as in `if.bind="moreCount > 0"`). A second check found the Refresh button still carrying its own SVG next to the mask (two arrows in the screenshots); it now fails on any `text-btn` with an inline SVG, and Refresh lost its SVG.
- Icons: 43 names (the 41 of D2 plus `up`, `down`) as `[data-icon]` masks in base.css; the `::before` rule applies to any element with `data-icon`, so the E5 arrows use it as icon-only `icon-btn`s.
- Contrast: no new test needed. `tests/tokens.spec.ts` already checks `--text-muted` on `--bg`, `--bg-toolbar`, `--bg-hover` and `--bg-selected` in both themes (AA), which are every state of the look; disabled buttons (opacity 0.45) are exempt under WCAG.
- Recording: the record button keeps `--danger` text while recording and its `stop` icon blinks (off under `prefers-reduced-motion`); the old dot and ring spans and their CSS went.
- Primary buttons (Go, Run, Dispatch, Publish, Apply) lost the accent fill with the look, as D1 says.
- Screenshots: 44 regenerated and checked by eye (components light/dark, profiler dark, timeline, messaging, store dark, router, services, settings, memory leak check, force branch, Elements and Sources panes); `console-formatter.png` only changed VM numbers and was reverted.
- E2E "Action buttons in real DevTools" passes on Aurelia 1 (4175) and Aurelia 2 (4173). Two `profiler-devtools` tests (longest script / Sources line) fail with and without this change (checked at the previous commit) and are left to QA.
