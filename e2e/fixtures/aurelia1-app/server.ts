const root = import.meta.dir;
const port = Number(process.env.PORT ?? 4175);
const aliases: Record<string, string> = { '/aurelia.js': 'node_modules/aurelia-script/dist/aurelia_router.esm.js' };

// Extension-less paths fall back to index.html so pushState routes survive a reload
Bun.serve({
  port,
  async fetch(request) {
    const { pathname } = new URL(request.url);
    const relative = aliases[pathname] ?? decodeURIComponent(pathname).replace(/^\/+/, '');
    if (relative.includes('..')) return new Response('Not found', { status: 404 });
    const file = Bun.file(`${root}/${relative || 'index.html'}`);
    if (await file.exists()) return new Response(file);
    if (!/\.[a-z]+$/i.test(relative)) return new Response(Bun.file(`${root}/index.html`));
    return new Response('Not found', { status: 404 });
  },
});
console.log(`Aurelia 1 fixture on http://localhost:${port}`);
