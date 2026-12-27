// sidebar-debug-host reads location.pathname when it loads; Node has none, and an import runs before any line of a spec
(globalThis as any).location ??= { pathname: '/e2e.html' };
