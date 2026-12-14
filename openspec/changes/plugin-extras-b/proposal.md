## Why

Backlog "#85 rest" keeps two plugin API extras that round 34 `plugin-extras-a` did not build because each needs a new contract method: editing plugin values and plugin Timeline layers. The user approved both for round 42 (pasted list "plugin value editing; plugin Timeline layers", 2026-12-14). The third part, the npm helper package, stays out: publishing to npm is ruled out by "local only".

Today a plugin can show rows and offer buttons (`onAction`), but a user who wants to change a plugin value must use an action with fixed choices, and a plugin cannot put its own events on the Timeline next to DOM events, messages and navigations.

Roadmap feature id: `plugin-extras-b` (roadmap "Next: round 42", item 2). Dependencies: none (the Timeline buffer change of `audit-leftovers` D4 lands first; this change only adds a layer).

## What Changes

- Contract: a row may carry `edit: '<edit id>'`; a plugin with `onEdit(editId, value, context)` gets those rows as editable values in the Plugins tab and in plugin inspector sections. The hook method `editPluginValue(pluginId, editId, value, componentId?)` calls it and answers `{ ok: true }` or `{ error }`; the content is pulled again after the edit.
- Contract: a plugin with `timeline(record)` is handed a `record` function while the Timeline records with the new **Plugins** layer on, and `null` when that stops. Each `record({ title, detail?, duration? })` adds one Timeline row of layer `plugins` tagged with the plugin's label.
- Timeline tab: a sixth layer chip "Plugins", shown only when a registered plugin has `timeline`; key 6 toggles it.
- The fixture plugins (Aurelia 1 `V1 Cart`, Aurelia 2 `Cart`) make Items editable and record "Item added" rows.
- Docs for plugin authors: the guide's Plugins section and the Antora "Plugin API (experimental)" section describe both methods with an example.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `plugin-api`: `onEdit` with `editPluginValue`; `timeline(record)`.
- `plugin-ui`: editable plugin rows and their error text.
- `timeline-recording`: the `plugins` layer.
- `timeline-tab-ui`: the Plugins chip.

## Impact

`src/hook/plugins.ts`, `src/hook/timeline.ts`, `src/hook/install.ts` (wiring, DevTools-closed handler), `src/shared/types.ts` (`PluginRow.edit`, `PluginInfo.hasTimeline`, `TimelineLayer`), `src/sidebar/sidebar-debug-host.ts` (`editPluginValue`), `src/sidebar/components/plugin-content.ts|html`, `src/panel/tabs/timeline-tab.ts|html`; fixtures `e2e/fixtures/aurelia1-app/src/plugin.js`, `e2e/fixtures/aurelia-app/src/plugins.ts` (rebuild both, and `dist-prod` for v2); unit and e2e specs; `docs/user-guide.md`, `docs/antora/modules/ROOT/pages/plugins.adoc`, `docs/team/architecture.md` (decision row). No new dependency, permission or manifest change; the pre-hook unchanged (3753 bytes, at most 3840); `hook.js` under its bar.
