;(function () {
  var blocks = document.querySelectorAll('.doc .listingblock code[data-lang="mermaid"]')
  if (!blocks.length) return
  var diagrams = Array.prototype.map.call(blocks, function (code) {
    var listing = code.closest('.listingblock')
    var diagram = document.createElement('pre')
    diagram.className = 'mermaid'
    diagram.textContent = code.textContent
    listing.classList.add('mermaid-block')
    listing.querySelector('.content').appendChild(diagram)
    return diagram
  })
  var script = document.createElement('script')
  script.src = document.currentScript.src.replace(/mermaid-blocks\.js(\?.*)?$/, 'mermaid.min.js')
  script.onload = function () {
    var dark = window.matchMedia('(prefers-color-scheme: dark)').matches
    window.mermaid.initialize({ startOnLoad: false, theme: dark ? 'dark' : 'default', securityLevel: 'strict', themeVariables: { fontFamily: getComputedStyle(document.body).fontFamily } })
    window.mermaid.run({ nodes: diagrams })
  }
  document.head.appendChild(script)
})()
