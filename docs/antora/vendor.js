const fs = require('fs')

fs.copyFileSync('node_modules/mermaid/dist/mermaid.min.js', 'supplemental-ui/js/mermaid.min.js')
fs.rmSync('supplemental-ui/katex', { recursive: true, force: true })
fs.cpSync('node_modules/katex/dist', 'supplemental-ui/katex', {
  recursive: true,
  filter: (src) => !/\.(woff|ttf|mjs)$|katex\.(js|css)$|README|katex-swap/.test(src) && !/contrib[\\/](?!auto-render\.min\.js)./.test(src),
})
fs.rmSync('supplemental-ui/fontawesome', { recursive: true, force: true })
fs.cpSync('node_modules/@fortawesome/fontawesome-free', 'supplemental-ui/fontawesome', {
  recursive: true,
  filter: (src) => /fontawesome-free$|[\\/](css|webfonts)$|all\.min\.css$|v4-shims\.min\.css$|\.woff2$|LICENSE\.txt$/.test(src),
})
