;(function () {
  var ICONS = {
    chevron: '<path d="m6 9 6 6 6-6"/>',
    terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3M12 15h5"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    spark: '<path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/>',
    out: '<path d="M7 17 17 7M8 7h9v9"/>',
  }
  function icon(name, cls) {
    return '<svg class="' + (cls || 'pm-icon') + '" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[name] + '</svg>'
  }

  document.querySelectorAll('.doc .listingblock.prompt').forEach(function (block, i) {
    var pre = block.querySelector('pre')
    var titleEl = block.querySelector(':scope > .title')
    var text = pre.textContent.replace(/\n$/, '')
    var label = titleEl ? titleEl.textContent.trim() : 'Prompt'
    var bodyId = 'prompt-body-' + (i + 1)
    var tools = [
      { href: 'https://chatgpt.com/?q=' + encodeURIComponent(text), icon: 'chat', label: 'Open in ChatGPT' },
      { href: 'https://claude.ai/new?q=' + encodeURIComponent(text), icon: 'spark', label: 'Open in Claude' },
    ]

    var head = document.createElement('div')
    head.className = 'prompt-head'
    head.innerHTML =
      '<button type="button" class="prompt-fold" aria-expanded="true" aria-controls="' + bodyId + '">' +
      icon('chevron', 'prompt-chevron') + icon('terminal', 'prompt-icon') + '<span></span></button>' +
      '<div class="prompt-actions">' +
      '<div class="pm-split">' +
      '<button type="button" class="pm-copy">' + icon('copy') + '<span>Copy prompt</span></button>' +
      '<button type="button" class="pm-toggle" aria-haspopup="menu" aria-expanded="false" aria-label="Open prompt in an AI tool">' + icon('chevron') + '</button>' +
      '</div>' +
      '<div class="pm-menu" role="menu" hidden>' +
      tools.map(function (t) {
        return '<a role="menuitem" href="' + t.href + '" target="_blank" rel="noopener">' + icon(t.icon) +
          '<span class="pm-text"><span class="pm-label">' + t.label + icon('out', 'pm-out') + '</span></span></a>'
      }).join('') +
      '</div></div>'
    head.querySelector('.prompt-fold span').textContent = label
    if (titleEl) titleEl.remove()
    block.insertBefore(head, block.firstChild)
    var content = block.querySelector(':scope > .content')
    content.id = bodyId
    var toolbox = block.querySelector('.source-toolbox')
    if (toolbox) toolbox.remove()

    var fold = head.querySelector('.prompt-fold')
    fold.addEventListener('click', function () {
      var open = fold.getAttribute('aria-expanded') !== 'true'
      fold.setAttribute('aria-expanded', String(open))
      content.hidden = !open
    })

    var copyLabel = head.querySelector('.pm-copy span')
    head.querySelector('.pm-copy').addEventListener('click', function () {
      navigator.clipboard.writeText(text).then(function () {
        copyLabel.textContent = 'Copied'
        setTimeout(function () { copyLabel.textContent = 'Copy prompt' }, 1500)
      })
    })

    var actions = head.querySelector('.prompt-actions')
    var menu = head.querySelector('.pm-menu')
    var toggle = head.querySelector('.pm-toggle')
    function setOpen(open) {
      menu.hidden = !open
      toggle.setAttribute('aria-expanded', String(open))
    }
    toggle.addEventListener('click', function (e) {
      e.stopPropagation()
      setOpen(menu.hidden)
    })
    menu.addEventListener('click', function () { setOpen(false) })
    document.addEventListener('click', function (e) {
      if (!actions.contains(e.target)) setOpen(false)
    })
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setOpen(false)
    })
  })
})()
