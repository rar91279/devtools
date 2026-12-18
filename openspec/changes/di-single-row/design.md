## Context

Today (`src/sidebar/components/inspector-view.html` lines 174-217, HEAD `e2265f6e`): each `.dep-row` has a `.dep-main` line (field, key link or text, faint kind word since `222bcb76`), then up to three `.dep-from` lines ("from <owner> · <lifetime>", "also registered in <owners> (not used)", `resolverText`) and a `.dep-preview` of up to four instance pairs. `mergeInjected` (`inspector-view.ts`) merges declared dependencies and held fields by key. "Container hierarchy" is a tree, one line per container with round markers. Styles: `src/sidebar/styles/inspector-internals.css` ("Dependency injection" block).

Data per row, all already sent by the hook (`EnhancedDependencyInfo`, `HeldService` in `src/shared/types.ts`): `name` (key, aliases joined for a held field), `registrationName`, `type` (kind), `instanceName`, `instancePreview`, `answeredBy` (owner name and id, `isRoot`, lifetime), `shadowed` (owners), `resolverText`. Contracts (docs/team/architecture.md section 4): pull through `IDebugHost.getEnhancedDISnapshot` as today; no new call, no push channel, no `types.ts` addition (the local `InjectedService` type gains view fields).

## What a developer needs

At a glance (every row, no action):

| Fact | Why |
|---|---|
| Field | The name the code uses (`this.route`); the strongest anchor when reading the class |
| Key | What was asked for (`ICurrentRoute`), and the way to Services |
| Lifetime | Shared or not: the first question when state leaks between components |
| Answering container | Which registration won; "service-scope" vs "Root" is the bug when a scoped service is not scoped |
| Unused farther registration (a flag, not the list) | Signals a shadowing surprise; the details can wait |

On demand (title, Services, Properties, docs):

| Fact | Where |
|---|---|
| Kind (interface, class, token) | Row at panel width (user added it as text in `222bcb76`), hidden below 320 px; the `I` prefix and Services say it too |
| Which containers shadow, "(not used)" | Row title; Services detail "Registered in" after the key link |
| Resolver explanation ("resolved when first used") | Row title; the Aurelia 1 key already names it (`Lazy.of(...)`, `NewInstance.of(...)`); user guide |
| Not-registered explanation for a class | Row title; user guide |
| Instance preview | Properties: the field is there, live, expandable and editable |
| Container chain | The one-line hierarchy under the list |

## Options

Widths: panel inspector about 560 px; Elements sidebar pane about 300 px. Plain text; `[...]` is a link (the key only in the panel; the owner when it has an owner id), `{...}` the warning colour, `~` the faint or muted colour. Light and dark use the same tokens as today (`--text-faint`, about 5:1 on both themes; `--warn`; `--accent-text` for links); nothing new.

### A. One line, facts after the key (recommended)

Panel, about 560 px:

```
v Dependency injection                                                     11
  Injected services
  route    [ICurrentRoute]                  ~interface · singleton · [Root]
  ea       [IEventAggregator]               ~interface · singleton · [Root]
  counter  [ScopedCounter]                  ~class · singleton · [service-scope]  {in 2 containers}
           [NewInstance.of(ScopedCounter)]  ~singleton · [service-scope]
           [Lazy.of(ApiClient)]             ~singleton · [Root]
           [Parent.of(EventAggregator)]     ~singleton · [Root]
           [IContainer]                     ~interface · this component's container
           [Lonely]                         ~class · not registered
           [Cache]                          ~class · a parent container
           [<resolver key>]                 ~a resolver
  api      [t]                              ~class · singleton · [Root]
  events   [IEventAggregator, EventAggre…]  ~interface · singleton · [Root]
  Container hierarchy  [Root] › [app] › service-scope
```

(The key column is not a grid; keys are shown padded here only for reading. Each line flows: field, key, facts.)

Elements pane, about 300 px (container below 320 px: kind hidden, key and owner ellipsize, the flag shortens):

```
v Dependency injection             11
  Injected services
  route    [ICurrentRoute] ~singleton · [Root]
  counter  [ScopedCounter] ~singleton · [service…] {×2}
           [NewInstance.of(Sc…] ~singleton · [serv…]
           [IContainer] ~this component's container
           [Lonely] ~not registered
  events   [IEventAggrega…] ~singleton · [Root]
  Container hierarchy [Root] › [app] ›
    service-scope
```

Edge rows:
- Shadowed: `{in 2 containers}` (1 + `shadowed.length`), the Services tab's words for the same fact; title "also registered in Root (not used)".
- Resolver keys: Aurelia 1 names carry the resolver (`Lazy.of`, `Factory.of`, `NewInstance.of`, `All.of`, `Optional.of`, `Parent.of`); the row shows the answering registration's lifetime and owner as today, and the title adds `resolverText`. Aurelia 2 resolver keys have no `answeredBy`: the row shows the head of `resolverText` ("a resolver"), the title the full sentence.
- No owner: "a parent container" as plain text (today's `answeredByOwner`); lifetime `unknown` is left out, as today.
- Not registered / own container: the head of `resolverText` up to its first ":" or " (" ("not registered", "this component's container"); the full text in the title.
- Minified names: shown as given (`t`); the field name next to it carries the meaning; the title holds `key` in full. No new handling.
- Held field with several keys: `name` is the joined keys as today; it ellipsizes, and the link's `aria-label` and the title keep all of them.
- Instance preview: gone from the row.

### B. One line with a per-row disclosure

```
  > route    [ICurrentRoute]   ~interface · singleton · [Root]
  v counter  [ScopedCounter]   ~class · singleton · [service-scope]  {in 2 containers}
               also registered in Root (not used)
               count: 3   label: "scoped"
```

Same collapsed line as A; expanding shows today's extra lines and the preview. Nothing lives only in a title. Cost: a keyed `expandedDeps` map, a third tab stop per row (toggle, key, owner), and a second state to keep per component. The extra lines are the ones the user asked to get rid of; the disclosure brings them back one click away.

### C. Table with column headers

```
  Field    Service                Lifetime    From
  route    [ICurrentRoute]        singleton   [Root]
  counter  [ScopedCounter] {×2}   singleton   [service-scope]
           [Lonely]               —           not registered
```

Aligned columns and headers, scannable for 10+ services. At 300 px four columns leave about 60 px each, so names cut hard; the headers cost a line; the empty Field cells of declared-only rows waste a column; and it is a table inside a list section, unlike every other inspector section (C5: tables are for live data lists, not facts).

## Accessibility (A)

- The list is `role="list"`, each row `role="listitem"`, so a screen reader announces "list, 11 items".
- Tab stops per row stay as today: the key link (panel only; `aria-label` and title "Show <name> in Services") and the owner link when it has an owner id ("Select <owner> in Components", "Select <owner>" in the panes). No new control.
- Reading order follows the visible line: "route, Show ICurrentRoute in Services, interface · singleton · Select Root in Components, in 2 containers".
- No row-specific fact is only in the title: the field, key, kind (panel width), lifetime, owner and the shadow flag are visible text; which container shadows is in the Services detail one Enter away on the key link (panel) and in the title; the sentences that only explain a kind of row (what a resolver does, why a class is not registered) are the same for every such row and are in the user guide. Below 320 px the kind word is hidden; it is a reading aid derivable from the key and shown in Services.
- The shadow flag is text, not colour alone; `--warn` is about 4.6:1 on the light background and passes on dark (`#fdd663`).
- Focus ring and hit targets unchanged (inline link buttons, row height `--row`).

## Decision

**A.** It is the row the user sketched, it keeps every link and every visible fact a developer scans for, and it is the smallest change: no new state, no new control, no hook bytes. B re-adds the lines the request removes; C fails at 300 px.

Removed from the section:
- The "from <owner> · <lifetime>" line (merged into the row; the word "from" moves to the title).
- The "also registered in … (not used)" line (now `in N containers` plus title; Services shows the containers).
- The resolver / not-registered line (head in the row only when no container answers; full text in the title).
- The instance preview (`.dep-preview`, `previewRows`): the field is under Properties.
- The hierarchy tree's markers and one-line-per-container layout.

Kept: the merge by key, `instanceName || name` as the link text (as today), the links and their labels, `.dep-row`, `.dep-field`, `.dep-kind`, `.dep-link`, `.container-tree`, `button.container-owner` (e2e selectors).

Container hierarchy: **fold** to one line, `Container hierarchy  Root › app › service-scope`, the current container in the accent colour as today, separators drawn with CSS `::before` so the text content stays "Root app service-scope" (the `two-apps-devtools` check keeps passing). It stays because the row names only the answering container; the chain explains why `service-scope` answers before `Root`. It wraps at narrow widths. Hiding it when nothing is injected is tab review finding 2, not decided, so not here.

### D1 Row model

`mergeInjected` adds per row: `lifetime` (left out when `unknown`; the kind and the owner render as today, the owner as link or text, joined by " · " separators in the template), `note` (head of `resolverText` up to the first ":" or " (", only when there is no `answeredBy`), `shadowCount` (`1 + shadowed.length` when `shadowed.length`), `title` (`from <owner> · <lifetime>`, "also registered in <owners> (not used)", the full `resolverText`, joined by "; "). The template binds these fields only, no method calls (CLAUDE.md).

### D2 Narrow

One `@container (max-width: 319.98px)` rule, the breakpoint the inspector header already uses: `.dep-kind` hidden, key `min-width: 6ch` with ellipsis, owner ellipsis, flag shows its short span (the `watched-long` / `watched-short` pattern of the section headers).

## Risks / Trade-offs

- [Aurelia 1 `NewInstance.of(X)` reads "singleton · service-scope"; the lifetime is the registration's, the value is a new instance] → same as today's "from" line; the key name says NewInstance. Open question 3.
- [The resolver head depends on the hook's sentence shape] → one unit test per text family; the texts live in `src/hook/di-snapshot.ts` in the same repo.
- [A declared dependency held in no field loses its preview] → the preview was a 4-pair glimpse; Services shows the registration. Open question 1.

## Open Questions

1. Drop the instance preview (recommended), or keep it behind a per-row disclosure (option B for that row only)?
2. Keep the kind word on the row at panel width (recommended, it is the text `222bcb76` added), or drop it everywhere?
3. Aurelia 1 `NewInstance.of(...)` rows: show "new instance" in place of the registration's lifetime? Panel-only, read from the key name.
4. Container hierarchy: one line (recommended), keep the tree, or remove it?

## Decisions (user, 2026-12-18)

1. The instance preview goes.
2. The kind word stays on the row at panel width (it hides only at the narrow pane width).
3. Aurelia 1 `NewInstance.of(...)` rows show "new instance" in place of the registration's lifetime (panel only, read from the key name).
4. The Container hierarchy becomes one line with the same links.

## Finding 2 (round 66)

Tab review finding 2 (decided with "build all of it" and Q5): a component that injects nothing shows a large block that says nothing. Today (`inspector-view.html` 164-215, HEAD `808a06be`) the section opens by default, says "Injects no services." and still draws the Container hierarchy.

- The header count slot shows "none" when `injectedServices` is empty (the existing `.section-count`, no new element).
- The section is collapsed on first selection when the list is empty and expanded when it has rows (Q5). The user's own toggle wins, as today.
- Opened while empty, it says "Injects no services." and draws no Container hierarchy (the chain explains which container answers; with no answers it explains nothing).
- e2e that used `second-note` for the hierarchy move to `second-app` (it injects `service` and `events`).

## Verify first (round 66)

1. How `expandedSections.dependencies` gets its default and whether it is remembered per component or per user (`inspector-view.ts`); the empty-default rule must not overwrite a remembered choice.
2. The `second-app` chain on the v2 fixture with `?twoApps` (expected "Root second-app"), and on Aurelia 1 which component the `two-apps-devtools` Aurelia 1 case selects.
3. Every e2e and unit selector that expects `.container-tree` or "Injects no services." for a component that injects nothing: `grep -rn "container-tree|Injects no services" tests e2e`.
4. `hasDependencies` and the second `.section-count` (line 169): which snapshots set both counts, so "none" does not show next to a legacy count.

## Verified

1. `expandedSections.dependencies` is one remembered preference per user (`PREF_SECTIONS`, shared by the surfaces, default open), written only by the user's toggle. The empty rule is a per-component `diOpen`: on a component's first DI load it is the preference and "has rows"; a toggle sets it and the preference and counts as that component's choice, also when made before the section loaded. The preference is never written by the default.
2. Old e2e text for `second-note` on v2 was "Container hierarchy Root second-app second-note", so `second-app` reads "Root second-app"; on Aurelia 1 `second-note` read "Root second-note" (the second app's root has no own container in the chain), so the two-apps e2e checks the hierarchy line on Aurelia 2 only.
3. Selectors that expected a hierarchy or "Injects no services." for a component that injects nothing: `two-apps-devtools` (`second-note`, moved to `second-app`), `aurelia1-devtools` (`user-card`, now waits for "none" and opens it), `pane-links-devtools` Aurelia 2 (`user-card` `.container-tree` owner link, now the Scope chain link as on Aurelia 1), and the unit link tests (their snapshot now has a dependency).
4. `hasDependencies` is true only for a legacy `DISnapshot` (no `version`) with dependencies; "none" shows only when `diUnavailableReason` is `none`, which needs no dependencies and no held fields, so it never stands next to a count.
