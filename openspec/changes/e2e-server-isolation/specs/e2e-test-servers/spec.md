## ADDED Requirements

### Requirement: Dedicated fixture ports
The default Playwright suite SHALL serve the Aurelia 2 preview build on port 4190 with `--strictPort`, the production build on 4174 and the Aurelia 1 fixture on 4175, and SHALL never start, reuse or stop a server on 4173, 4180, 4181 or 5173. The v2 server command SHALL be set in the Playwright config, so the fixture's `package.json` scripts do not decide the port.

#### Scenario: Developer dev server on 4173 [e2e]
- **GIVEN** a `vite` dev server of the v2 fixture runs on port 4173
- **WHEN** the default suite runs `inspector-devtools.spec.ts`
- **THEN** the tests open `http://localhost:4190`, pass against the bundled preview build, and the server on 4173 still runs afterwards

### Requirement: Reuse only the fixture build
Before any test, the suite SHALL check every v2 fixture server it uses through `/__e2e-fixture`, which only the fixture's preview server answers, with the expected `outDir` (`dist` on 4190, `dist-prod` on 4174, `dist-docs` on 4176), and the v1 server through its page loading `/dist/app.js`. On a mismatch it SHALL fail before the first test with the port and what answered, and SHALL not stop that server.

#### Scenario: Dev server on the preview port [e2e]
- **GIVEN** a `vite` dev server of the v2 fixture runs on port 4190
- **WHEN** the default suite starts
- **THEN** it fails before the first test with "Port 4190 is served by something other than the e2e fixture" and the dev server still runs

#### Scenario: Preview build reused [e2e]
- **GIVEN** the fixture's preview build already runs on 4190
- **WHEN** the default suite starts locally
- **THEN** the server is reused and the tests run

#### Scenario: Marker answer [unit]
- **WHEN** the guard reads `{"fixture":"aurelia-app","outDir":"dist"}` for 4190, the fixture's `index.html` for 4190, or a refused connection
- **THEN** it passes, fails naming port 4190 and "index.html", and fails naming port 4190 and the connection error
