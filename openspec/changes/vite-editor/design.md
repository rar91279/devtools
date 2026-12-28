## Context

Read in Vite 7.3.6, never called: `/__open-in-editor?file=<path>:<line>:<column>` resolves `file` against the folder the server runs in, answers 500 without `file`, and else 200 with nothing, also when the file does not exist or no editor opened. The middleware stands behind the one for `base`, so with `base: "/app/"` the address is `/app/__open-in-editor`; without the base it answers 404. The manifest allows `http://localhost/*` and `http://127.0.0.1/*`, and the extension reads `package.json` files from the dev server that way already.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing; `EditorPreset` in `editor-link.ts` gets `vite`.

## Verify first

1. A server of the test's own: the request from the panel arrives, on localhost, with the path and line encoded once.
2. `isViteUrl` recognises a page of the dev server; `vite preview` and builds are none.
3. The path to send: absolute with a project folder, else relative to the folder of the server. A root below it (monorepo) gives a wrong relative path; measure with the fixture.
4. Pages of another origin or https: no permission. If the call needs one, stop there and report; the entry stays JetBrains' for them.

## Decisions

- The extension page sends the request, as `installedVersion` does: it is none of the page's, a CSP does not block it and the status can be read.
- The address is built from the URL of `@vite/client` of the selected frame, so `base` and port are right.
- 200 without HTML: "Sent …". Another status, an HTML answer or no answer is a failure of R100/1.
- The project folder is not needed for this entry when the path is known; it is used when there is one.
- `hasEditorChoice()` decides about the default; the default is never stored. The Settings select shows the editor in use.
- Port and unsigned text stay with JetBrains only.
- The DevTools link handler follows the same default.
- Chosen by hand on a page without Vite, the click fails with "This page does not come from a Vite dev server."

## Risks

- DANGER: a real call starts a real editor. Every test answers with a server of its own or a stub and proves before the click that it is active: a first request must arrive there. `dev-server-editor-devtools.spec.ts` runs a real Vite on port 4193: it chooses an editor by template today, so check that no click there can fall back to the new default, and block `/__open-in-editor` in that server. `package-versions-devtools.spec.ts` fakes `@vite/client` with a server of its own. The dev server on 4173 is the user's: never open it.
