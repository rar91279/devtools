;(function () {
  var doc = document.querySelector('article.doc')
  if (!doc || !(doc.querySelector('.stemblock') || /\\\(/.test(doc.textContent))) return
  var base = document.currentScript.src.replace(/js\/math\.js(\?.*)?$/, 'katex/')
  var css = document.createElement('link')
  css.rel = 'stylesheet'
  css.href = base + 'katex.min.css'
  document.head.appendChild(css)
  load('katex.min.js', function () {
    load('contrib/auto-render.min.js', function () {
      window.renderMathInElement(doc, {
        delimiters: [
          { left: '\\[', right: '\\]', display: true },
          { left: '\\(', right: '\\)', display: false },
        ],
        throwOnError: false,
      })
    })
  })

  function load (file, done) {
    var script = document.createElement('script')
    script.src = base + file
    script.onload = done
    document.head.appendChild(script)
  }
})()
