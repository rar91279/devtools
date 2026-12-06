const root = import.meta.dir;
const port = Number(process.env.PORT ?? 4175);
// Chrome's automatic workspace folders file, also read by Open in editor when no project root is saved
const devtoolsJson = { workspace: { root, uuid: '0b7d3c55-2f4e-4a8b-9c1d-7e6f5a4b3c2d' } };

// Serves the fixture root (index.html, style.css, the webpack output in dist/); extension-less paths fall back to index.html so pushState routes survive a reload
Bun.serve({
  port,
  async fetch(request) {
    if (new URL(request.url).pathname === '/.well-known/appspecific/com.chrome.devtools.json') return Response.json(devtoolsJson);
    // The request user-detail's activate makes, for the Profiler's Requests rows
    const user = /^\/api\/users\/([^/]+)$/.exec(new URL(request.url).pathname);
    if (user) return Response.json({ id: user[1], name: `User ${user[1]}` });
    const relative = decodeURIComponent(new URL(request.url).pathname).replace(/^\/+/, '');
    if (relative.includes('..')) return new Response('Not found', { status: 404 });
    const file = Bun.file(`${root}/${relative || 'index.html'}`);
    if (await file.exists()) return new Response(file);
    if (!/\.[a-z]+$/i.test(relative)) return new Response(Bun.file(`${root}/index.html`));
    return new Response('Not found', { status: 404 });
  },
});
console.log(`Aurelia 1 fixture on http://localhost:${port}`);
