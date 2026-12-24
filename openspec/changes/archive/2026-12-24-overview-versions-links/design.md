## Context
Measured on the fixture's dev server: `GET <base>/node_modules/<package>/package.json` answers 200 `application/json` with the version; a missing package answers 200 `text/html` (the index.html fallback).

## Decisions
- The extension page asks, not the page. The request is then in none of the page's lists (Network panel, Timeline, Profiler) and needs no filter in the hook. `localhost` and `127.0.0.1` are in the manifest's host permissions; another host answers only when the user allowed the extension there, else the version stays unknown.
- The gate is a Vite URL the frame itself loaded, of the frame's own origin. Its prefix is the base path.
- Package names come from the dep file names (`@aurelia_router_development.js` is `@aurelia/router`). When none is a core package, `@aurelia/runtime-html` and `aurelia` (Aurelia 1: `aurelia-framework`) are asked for.
- A page keeps only its first 250 resource timing entries. On a page with one document the dep names therefore come from the DevTools resource list; the check of the client stays with the frame.
- Each `package.json` is asked once per document, failures too, with a limit of 2 seconds. A dep that loads later is asked when versions are read next.
- A script URL wins over the installed version of the same package, because it names what was loaded.
- The rule "one app of that major in the frame" stays, so a page with two Aurelia 2 apps shows "Aurelia 2" with that reason.
- Mixed versions are marked for Aurelia 2 only, whose packages are released together. The word "differs" carries the meaning, the colour repeats it.

## Not done
Other dev servers: webpack-dev-server serves its output and a static folder (`public` by default), not `node_modules`, and its URLs have no fixed sign to gate on. This comes from its documentation and was not measured.

No logo and no tiles as in Vue's overview: the app sections say more.
