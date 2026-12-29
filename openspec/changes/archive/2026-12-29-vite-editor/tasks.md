## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: default on a Vite page and on others; a stored choice; base path; line and column; 200, 404, HTML, no answer; the link handler; Settings without port; the words.
- [x] 1.3 Say whether the frame comes from a Vite dev server, from the read that proves versions.
- [x] 1.4 Preset, default and the request.
- [x] 1.5 Settings and the link handler.
- [x] 1.6 Go through every browser test that presses Editor on a fixture and stub it; list them in Results.
- [x] 1.7 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.8 Docs in sync: `open-in-editor.adoc`, `settings.adoc`; one line in `CHANGELOG.md`.
- [x] 1.9 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] a server of the test's own with `@vite/client` and a fake `/__open-in-editor`: the click sends file and line, the sentence shows, a chosen editor wins. No real editor starts.

## Results

Built. Points of `design.md`:

1. **The request:** path, line and column are encoded once, checked with a stubbed `fetch`. The stand-in in front of a real Vite 7.3.6 answered from a script; the real address was never called. The call from the panel itself is the e2e, not run.
2. **Vite pages:** only the client counts, loaded by the frame itself from its own origin. A pre-bundled file alone, a build and `vite preview` have none.
3. **Path:** relative to the folder of the server without a project folder, else absolute. The served path holds the `base`, which is no folder, so it is cut off. When Vite is started from another folder than the app's, the relative path is wrong; the guide says to set the project root.
4. **Another origin or `https`:** needs a permission, because the answer cannot be read without one. Not built: JetBrains IDEs stay the default there, and the entry chosen by hand says which addresses work. It is in the backlog.

Decided while building:

- **A project root is no choice.** Settings saved root and editor together, so typing a root would have stored the default. Now only the root is stored while nobody chose an editor. Whoever saved a root before has JetBrains IDEs stored, and that counts.
- **The default is read** with the origin, when an app starts, when Settings opens and at the click, because a page that reloads may not have its scripts yet.
- **The title** reads "in your editor", since Vite picks the program.
- **A file outside the project folder** is not sent, as for every other editor.

Browser tests that press Editor on a page of a Vite dev server: only `dev-server-editor-devtools` (4193); it chooses a custom URL first. `open-template-devtools` (4178) and `dev-deps-area-devtools` (4194) run Vite and never press it. All three now start through `e2e/helpers/dev-server.ts`, with `vite.e2e.config.ts` putting a stand-in before Vite's own address; the helper throws when the stand-in does not answer. They use the cache `.vite-e2e`, so the server on 5173 keeps its own. `package-versions-devtools` fakes the client and never presses Editor; the fixtures behind it have no such address. The other specs use `vite preview` (4192, 4174, 4176) or the server of the Aurelia 1 fixture (4175), where the default stays JetBrains IDEs.

Bytes: 0. hook.js 259,987; hook-plugins.js 19,967; hook-agents.js 29,987; prehook.js 3,714.
