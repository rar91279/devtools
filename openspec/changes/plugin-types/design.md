## Context
Source types: `PluginRegistration` and `PluginContext` in `src/hook/plugins.ts`; `PluginContent`, `PluginSection`, `PluginRow`, `PluginTable` and `PluginAction` in `src/shared/types.ts`. "Provider and handler results are synchronous" and "Plugin API shapes and lifetime" describe them. architecture.md section 4: no contract changes.

## Verify first
- That Antora serves `attachments/` in this site, and how the README or guide links to it.
- Which types differ on purpose: `truncated` is written by the hook and not by the plugin, `onAction` returns `unknown` in the source and a message in the guide.

## Decisions
- Written by hand and checked, not generated: a generator would need a declaration bundler. The test assigns each public type to its source type and back with `tsc` types (`Equal<A, B>`), so `bun run typecheck` fails on a difference; a second test compiles the examples of the Plugins page against the file.
- The file declares the types and adds the events to `WindowEventMap`. It has no import and works as a global or as a module by one `export {}` line.
- Each member has one line of explanation, taken from the guide.

## Found while building
- Antora serves `attachments/` in this site: the built page links `_attachments/aurelia-devtools-plugin.d.ts`.
- The Plugins page includes the file instead of a second copy of the shapes, so the two cannot drift.
- The source types became exact instead of the test holding exceptions: `panel` and `inspector` return the content without `truncated`, and a Timeline row has a type (`detail` is an object, since the hook drops any other value).
- `viewModel` is `any` in both: `inspector` runs for every selected component, and with `object` the example of the guide does not compile.
- The file is a module, so its short names do not become global; only the three events are. The older `aurelia-devtools-panel-*` events are left out, since new plugins do not need them.
- `tests/plugin-types.check.ts` holds the equality for `bun run typecheck`. The repo compiles without strict null checks, so `tests/plugin-types.spec.ts` compiles it again strictly, and repeats it with an added member in five types to show that it fails.
