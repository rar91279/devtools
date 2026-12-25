## Context
- `getTemplateSnapshot` and `getScopeChain` are hook calls. `validationSnapshot` and `i18nSnapshot` are in `hook-plugins.js`, which only the panel loads today.
- `SourceLocator` finds the text of a class in the scripts of the page and follows the source map; the devtools page has one for the link handler.

## Verify first
- The locator is given a class text that comes from the page. A page could ask in this way whether a script of another origin holds a text. Limit it to scripts of the page's own origin and look whether the fixtures' dev servers still work.
- Two apps, or a class in a bundle without a map: the answer must be missing, never wrong.
- Bytes left after item 6. Order when it gets tight: `definition` with file, `forms`, `i18n`, `scope`, `template`.

## Decisions
- `template`: each binding as the template writes it (`writtenBinding`), at most 100, with its value. The controllers come from the component tree, not from the inspector's Template list: that list names those of nested components too and has none on Aurelia 1, and the tree has their ids. `scope`: per frame its kind and names with short values, nearest first.
- A long list ends with "and 5 more", as in `reactivity`.
- `forms`: per controller its component, fields, rules and errors. `i18n`: locale, fallbacks, missing and untranslated keys, an optional `id` as filter. Without the plugin the `error` says that the app does not use it.
- `forms` and `i18n` ask for `hook-plugins.js` when they are first read and the hook lists the plugin, not with the first agent call: an app can start after that call, and most agents never read the two. The script got one argument, so that an agent's read of the forms leaves the elements the Validation tab can reveal.
- One signal, `agents-ask`, with the name of what is wanted: `plugins` or `aui-<n>`; anything else is ignored. The answer comes back through `provideAnswer`.
- File and line: the devtools page reads the class text through the hook, for the one component the hook names, and accepts only an id of the form `aui-<n>`. It gives back the path as the source map names it and a line, never the project root from Settings. The path is relative to the project, except where the page's own map names an absolute one.
- Without a source map there is no file: a script does not say whether it is a bundle, and `app.js` with the class `App` in it looks like the source.
- Scripts, maps and original files are read only from the page's own origin, so a page cannot make DevTools request another one.
- No area for what `evaluate_script` of the client does just as well.

## Bytes
hook.js 257,185 to 258,093, hook-agents.js 28,528 to 29,230, hook-plugins.js 18,965 to 18,980. The areas took 1,600 bytes in hook-agents.js; 900 came back because `aurelia_issues` no longer carries the texts only the Problems tab shows. Nothing is left out.

## Noise review
Nothing visible.
