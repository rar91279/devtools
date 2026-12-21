## Context

Read on HEAD `e90e8071`. Bytes (built): `build/hook.js` 254,206 of 260,000, `hook-plugins.js` 16,707, pre-hook 3,714.

At HEAD (all still open):
- `inspector-view.ts:671-673` `kindLabel`: 'custom attribute' or 'custom element'; `nodeType` is a `SelectedNodeType`; the tree kind type has `template-controller` (`types.ts:548`).
- `services-tab.ts:395` column `{ id: 'lifetime', label: 'Lifetime' }`, `services-tab.html:53` header text, `:88` detail state; `services-tab.ts:703` 'declared'.
- `timeline-tab.ts:35` layer `{ label: 'Events', tag: 'Event', hint: 'DOM events handled by event bindings and watched property changes' }`; `:255` title column `label: 'Event'`; `timeline-tab.html:86` header, `:160` section "Event".
- `shared/profile.ts:61-63` `${span.name} ${span.kind}` for activate/deactivate; the hook's activity text `${name} activate` (`hook/profiler.ts:163`).
- `src/sidebar/format.ts:172-175` `property: 'prop'`, `attribute: 'attr'`, `interpolation: '${}'`, and `fn`.

## Verify first

1. `SelectedNodeType` and what the shell sets for a selected template controller: if a template controller arrives as `custom-attribute`, the kind must come from the tree node's `kind`; confirm the value reaches `inspector-view` without hook change.
2. Grep `e2e/`, `tests/`, `docs/`, `openspec/specs` for "Lifetime", `'Event'`, "Event detail", "Event section", "declared", "prop", "attr" labels and list the hits first; selectors change in the same commit as the text.
3. Whether the profile (live and saved) tells the panel it is Aurelia 1 (a `version` on the profile or the shell's detected version for live profiles). If a saved Aurelia 1 profile carries no version, relabel only live profiles and say so; do not add hook bytes for saved files. The activity name `<name> activate` from the hook is relabelled the same way on the panel side.
4. Column prefs: `TableColumns('services', ...)` stores by id; confirm a renamed label keeps the stored widths.

## Decisions

**D1 Words only.** Data fields, ids, layer keys and saved-file formats keep their names (`lifetime`, `events`, `activate`); only shown words change, so saved Timelines, profiles and column settings still load.

**D2 Timeline words.** Type tag and chip: "DOM event" / "DOM events"; chip title "DOM events handled by event bindings, and @watch changes"; detail section and region: "Details"; title column header: "Name". A `@watch` change row keeps its own tag if it has one; if it shares "Event" today, it reads "Watch" (check in Verify first 2).

**D3 Registration.** Column header, detail label and docs say "Registration"; values (singleton, transient, instance, callback, alias, array) stay.

**D4 Aurelia 1 spans.** On Aurelia 1 only, `activate` spans and activities show "attach", `deactivate` show "detach". Aurelia 2 unchanged.

**D5 Binding labels.** The short labels become the words; the column or chip that holds them may need a wider minimum, checked by the UX expert at 320 px.

## Not done

- 'BUTTON.onclick' in "Longest script" (part of 1.13, finding 3.38): it needs the Aurelia trigger joined to the long-frame script, not a word swap; built in round 82 with the Profiler small findings.
- Timeline detail trimming (3.29, 3.30): their planned round.
