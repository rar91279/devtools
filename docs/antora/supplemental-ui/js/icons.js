;(function () {
  var icons = document.querySelectorAll('.doc span.icon > i.fa')
  if (!Array.prototype.some.call(icons, function (i) { return !i.closest('.admonitionblock') })) return
  var base = document.currentScript.src.replace(/js\/icons\.js(\?.*)?$/, 'fontawesome/css/')
  ;['all.min.css', 'v4-shims.min.css'].forEach(function (file) {
    var css = document.createElement('link')
    css.rel = 'stylesheet'
    css.href = base + file
    document.head.appendChild(css)
  })
})()
