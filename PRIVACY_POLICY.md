# Privacy Policy for Aurelia DevTools

**Last Updated:** December 8, 2026

## Overview

Aurelia DevTools is a Chrome DevTools extension for inspecting and debugging Aurelia 1 and Aurelia 2 applications. This policy explains what the extension does with data when you use it.

## What Data We Collect

**The extension collects no user data.** It has no analytics, no usage statistics and no telemetry, and it sends nothing to the extension's authors or to third parties.

## How the Extension Works

1. **Detection**: on the pages you open, small content scripts check whether the page runs Aurelia.
2. **Inspection**: while DevTools is open on an Aurelia page, the extension reads the app's components, bindings and state and shows them in DevTools. This data stays in memory and is gone when you close DevTools.

## Data Handling

- **Settings**: Settings and remembered filters are kept in the extension's local storage on your computer.
- **Files**: Profiles, Store exports and other files are written only when you save them, as a normal Chrome download.
- **Network**: Open in editor, and choosing a JetBrains IDE in Settings (or pressing Search again there), ask your own IDE on your computer (localhost) to open the file or to find which JetBrains IDE is running. On a page that a Vite dev server on your computer serves, Open in editor asks that server to open the file, unless you chose another editor. To find a component's source file for Open in Sources and Open in editor, the extension reads the source maps and the DevTools workspace file from the server of the page you are inspecting. Nothing else is sent anywhere.

## Permissions

The extension declares no API permissions. Chrome grants these host permissions at install:

- **`http://localhost/*`**: to reach your own IDE or Vite dev server on localhost for Open in editor and the JetBrains IDE search in Settings, and to read the project folder a local dev server publishes.
- **`http://127.0.0.1/*`**: the same for an IDE or dev server reached as 127.0.0.1.

These host permissions are optional, and the extension does not ask for them:

- **`file:///*`**, **`http://*/*`**, **`https://*/*`**: reserved for reading the inspected page's source maps. The content scripts that find Aurelia run on every page you open, and Chrome lets the extension read those pages' files for Open in Sources and Open in editor without a separate grant.

These permissions are used only for debugging and enable no data collection or tracking.

## Third-Party Services

The extension does not use or send data to any third-party service, analytics platform or external API.

## Changes to This Policy

We may update this policy. Changes are shown by the "Last Updated" date above.

## Contact Information

For questions about this policy or the extension:

- Visit the [Aurelia website](https://aurelia.io)
- Open an issue on the [Aurelia DevTools GitHub repository](https://github.com/aurelia/devtools)
