## Context

Code read on 2026-12-14 at `fe157ce1`:
- `src/hook/plugins.ts`: registrations come from `aurelia-devtools-plugin-register` events; functions are kept through `fn()` (`panel`, `inspector`, `onAction`); every call goes through `call()` (isolated, `slowMs` over 50 ms); content is sanitized and cut (`MAX_SECTIONS` 20, `MAX_ROWS` 200, `MAX_BYTES` 64 KB). `runPluginAction` passes `deps.context(componentId)` or `null`.
- `src/shared/types.ts`: `PluginRow { label, value, hint? }`; `PluginInfo { id, label, order, builtIn, hasPanel, hasInspector }`; `TimelineLayer = 'events' | 'event-bus' | 'navigation' | 'errors' | 'warnings'`.
- `src/sidebar/components/plugin-content.html` renders rows with `<property-list copyable.bind="false">`; `property-list` already edits values through its `editable` and `setValue(name, value)` bindables and parses typed text into a value.
- `src/hook/timeline.ts` keeps `rec` flags per layer and `ALL_LAYERS`; `src/panel/tabs/timeline-tab.ts` has a fixed `LAYERS` list, chip state in `PREF_TIMELINE_LAYERS_OFF`, keys 1-5.
- Round 34 review of #85: editing plugin values (M) and plugin Timeline layers (M), each a new contract method.

## Goals / Non-Goals

**Goals:** a plugin can make a row's value editable and can add Timeline rows; no cost for pages without such plugins; no cost for a timeline plugin while the Timeline does not record its layer.

**Non-Goals:** the npm helper (local only); editing objects or arrays (primitives only); one chip per plugin; editing built-in plugin rows.

## Decisions

D1. Edit contract. A row gets `edit?: string`. The hook keeps `edit` only for plugins with `onEdit`; for others it is removed while sanitizing, so the UI needs no extra flag. `editPluginValue(pluginId, editId, value, componentId?)` accepts only `string`, `number`, `boolean` and `null` (other values: `{ error: 'Only text, numbers, true/false and null can be set' }`), calls `onEdit(editId, value, context)` through the existing isolated call, and answers `{ ok: true }`, `{ error: 'Unknown plugin <id>' }` or `{ error: <thrown message> }`.

D2. Edit UI. In `plugin-content`, a section with editable rows passes `editable` and a `setValue` that maps the row label to its edit id (first row with that label in the section) and calls `editPluginValue` with the shown component id for inspector sections. After the answer the content is pulled again. An error shows under the section "Could not set <label>: <message>" (`role="alert"`), cleared like action errors when another result id is shown. Rows without `edit` keep the read-only title.

D3. Timeline contract. A registration may have `timeline(record)`. The hook calls `timeline(record)` for each such plugin when recording starts with the `plugins` layer on, when the layer is turned on while recording, and when such a plugin registers while it records; it calls `timeline(null)` on stop, when the layer is turned off, on unregister, on Clear (then again with a fresh `record`) and from the DevTools-closed handler. A throw is caught and ignored. `record(row)` is a no-op after its session ended (it checks a session counter), so a plugin holding an old `record` writes nothing.

D4. Plugin rows. `record({ title, detail?, duration? })` pushes `{ layer: 'plugins', title: String(title).slice(0, 200), t: now, detail: sanitize({ Plugin: label, ...detail }), duration }` when `duration` is a finite number ≥ 0. Rows count against the normal buffer; no per-plugin cap. The title is shown with the plugin label as the row tag.

D5. Plugins chip. `PluginInfo` gains `hasTimeline`. The Timeline tab shows the "Plugins" chip (hint "Rows added by Aurelia plugins", key 6) only when `getPlugins()` lists a plugin with `hasTimeline`; it reads the list when the tab is shown and on `plugins-changed`. The layer is on by default and persisted like the others. The tab title stays unchanged. When the chip is hidden the hook still treats `plugins` as an ordinary layer, so a plugin that registers later starts recording at once if the layer is on.

D6. Fixtures. Both fixture plugins mark Items `edit: 'items'`; `onEdit` accepts a whole number ≥ 0 and throws "Items must be a whole number" otherwise; `timeline` keeps `record` and Add item records `{ title: 'Item added', detail: { items } }`.

## Risks / Trade-offs

- D3 hands page code a function that writes into the hook's buffer; D4 sanitizes and cuts every row, and the buffer cap bounds the total.
- D2 maps edits by label; two editable rows with the same label in one section edit the first. Documented for plugin authors.
- A plugin that records thousands of rows per second pushes other layers out of the buffer; the user can turn the Plugins chip off.

## Results

(filled by the developer: commits, test names, measurements)
