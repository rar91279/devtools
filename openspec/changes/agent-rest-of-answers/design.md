## Context
- `getTemplateSnapshot` and `getScopeChain` are hook calls. `validationSnapshot` and `i18nSnapshot` are in `hook-plugins.js`, which only the panel loads today.
- `SourceLocator` finds the text of a class in the scripts of the page and follows the source map; the devtools page has one for the link handler.

## Verify first
- The locator is given a class text that comes from the page. A page could ask in this way whether a script of another origin holds a text. Limit it to scripts of the page's own origin and look whether the fixtures' dev servers still work.
- Two apps, or a class in a bundle without a map: the answer must be missing, never wrong.
- Bytes left after item 6. Order when it gets tight: `definition` with file, `forms`, `i18n`, `scope`, `template`.

## Decisions
- `template`: each binding as the template writes it (`writtenBinding`), at most 100. `scope`: per frame its kind and names with short values, nearest first.
- `forms`: per controller its component, fields, rules and errors. `i18n`: locale, fallbacks, missing and untranslated keys, an optional `id` as filter. Without the plugin the `error` says that the app does not use it.
- With the first agent call the devtools page also evaluates `hook-plugins.js` when the hook lists the i18n or validation plugin; its bar and content stay as they are.
- File and line: the devtools page reads the class text through the hook, for the one component the hook names, and accepts only an id of the form `aui-<n>`. It gives back a path relative to the project and a line, never the project root from Settings.
- No area for what `evaluate_script` of the client does just as well.

## Noise review
Nothing visible.
