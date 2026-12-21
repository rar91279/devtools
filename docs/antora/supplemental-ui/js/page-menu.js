;(function () {
  var doc = document.querySelector('article.doc')
  var title = doc && doc.querySelector('h1.page')
  if (!title) return

  var ICONS = {
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    md: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 15V9l2.5 3L11 9v6M17 9v6m-2.5-2.5L17 15l2.5-2.5"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    spark: '<path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/>',
    pdf: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    out: '<path d="M7 17 17 7M8 7h9v9"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
  }
  function icon(name, cls) {
    return '<svg class="' + (cls || 'pm-icon') + '" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[name] + '</svg>'
  }

  var pageUrl = location.href.split('#')[0]
  var prompt = 'Read ' + pageUrl + ' so I can ask questions about it.'
  var items = [
    { id: 'copy', icon: 'copy', label: 'Copy page', hint: 'Copy page as Markdown for LLMs' },
    { id: 'view', icon: 'md', label: 'View as Markdown', hint: 'View this page as plain text', out: true },
    'sep',
    { href: 'https://chatgpt.com/?hints=search&q=' + encodeURIComponent(prompt), icon: 'chat', label: 'Open in ChatGPT', hint: 'Ask ChatGPT about this page', out: true },
    { href: 'https://claude.ai/new?q=' + encodeURIComponent(prompt), icon: 'spark', label: 'Open in Claude', hint: 'Ask Claude about this page', out: true },
    'sep',
    { id: 'pdf', icon: 'pdf', label: 'Export as PDF' },
  ]

  var box = document.createElement('div')
  box.className = 'page-menu hide-for-print'
  box.innerHTML =
    '<div class="pm-split">' +
    '<button type="button" class="pm-copy">' + icon('copy') + '<span>Copy</span></button>' +
    '<button type="button" class="pm-toggle" aria-haspopup="menu" aria-expanded="false" aria-label="More page actions">' + icon('down') + '</button>' +
    '</div>' +
    '<div class="pm-menu" role="menu" hidden>' +
    items.map(function (it) {
      if (it === 'sep') return '<hr>'
      var body = icon(it.icon) + '<span class="pm-text"><span class="pm-label">' + it.label +
        (it.out ? icon('out', 'pm-out') : '') + '</span>' + (it.hint ? '<span class="pm-hint">' + it.hint + '</span>' : '') + '</span>'
      return it.href
        ? '<a role="menuitem" href="' + it.href + '" target="_blank" rel="noopener">' + body + '</a>'
        : '<button type="button" role="menuitem" data-action="' + it.id + '">' + body + '</button>'
    }).join('') +
    '</div>'
  title.parentNode.insertBefore(box, title)
  doc.classList.add('has-page-menu')

  var menu = box.querySelector('.pm-menu')
  var toggle = box.querySelector('.pm-toggle')
  var copyLabel = box.querySelector('.pm-copy span')

  function setOpen(open) {
    menu.hidden = !open
    toggle.setAttribute('aria-expanded', String(open))
  }
  toggle.addEventListener('click', function (e) {
    e.stopPropagation()
    setOpen(menu.hidden)
  })
  document.addEventListener('click', function (e) {
    if (!box.contains(e.target)) setOpen(false)
  })
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') setOpen(false)
  })

  function copyPage() {
    navigator.clipboard.writeText(toMarkdown()).then(function () {
      copyLabel.textContent = 'Copied'
      setTimeout(function () { copyLabel.textContent = 'Copy' }, 1500)
    })
  }
  box.querySelector('.pm-copy').addEventListener('click', copyPage)
  menu.addEventListener('click', function (e) {
    var action = e.target.closest('[data-action]')
    setOpen(false)
    if (!action) return
    var id = action.getAttribute('data-action')
    if (id === 'copy') copyPage()
    if (id === 'pdf') window.print()
    if (id === 'view') {
      var blob = new Blob([toMarkdown()], { type: 'text/plain;charset=utf-8' })
      window.open(URL.createObjectURL(blob), '_blank')
    }
  })

  function abs(url) {
    return url ? new URL(url, location.href).href : ''
  }

  function code(text) {
    return text.indexOf('`') < 0 ? '`' + text + '`' : '`` ' + text + ' ``'
  }

  function tex(n) {
    var src = n.querySelector('annotation[encoding="application/x-tex"]')
    src = src ? src.textContent.trim() : n.textContent
    return n.classList.contains('katex-display') ? '$$\n' + src + '\n$$' : '$' + src + '$'
  }

  function inline(node) {
    var out = ''
    node.childNodes.forEach(function (n) {
      if (n.nodeType === 3) { out += n.textContent.replace(/\s+/g, ' '); return }
      if (n.nodeType !== 1) return
      var tag = n.tagName
      if (n.classList.contains('anchor')) return
      if (n.classList.contains('katex-display') || n.classList.contains('katex')) { out += tex(n); return }
      if (tag === 'STRONG' || tag === 'B') out += '**' + inline(n).trim() + '**'
      else if (tag === 'EM' || tag === 'I') out += '_' + inline(n).trim() + '_'
      else if (tag === 'CODE' || tag === 'KBD') out += code(n.textContent)
      else if (tag === 'BR') out += '\n'
      else if (tag === 'A') out += '[' + inline(n).trim() + '](' + abs(n.getAttribute('href')) + ')'
      else if (tag === 'IMG') out += '![' + (n.getAttribute('alt') || '') + '](' + abs(n.getAttribute('src')) + ')'
      else out += inline(n)
    })
    return out
  }

  function list(el, depth) {
    var ordered = el.tagName === 'OL'
    var pad = '  '.repeat(depth)
    return Array.prototype.map.call(el.children, function (li, i) {
      var head = ''
      var rest = ''
      li.childNodes.forEach(function (c) {
        if (c.nodeType === 1 && (c.tagName === 'UL' || c.tagName === 'OL')) rest += '\n' + list(c, depth + 1)
        else if (c.nodeType === 1 && c.querySelector && c.querySelector(':scope > ul, :scope > ol')) {
          head += inline(c.querySelector('p') || c)
          c.querySelectorAll(':scope > ul, :scope > ol').forEach(function (l) { rest += '\n' + list(l, depth + 1) })
        } else head += c.nodeType === 1 ? inline(c) : c.textContent
      })
      return pad + (ordered ? i + 1 + '. ' : '* ') + head.trim().replace(/\s+/g, ' ') + rest
    }).join('\n')
  }

  function table(el) {
    var rows = Array.prototype.map.call(el.querySelectorAll('tr'), function (tr) {
      return '| ' + Array.prototype.map.call(tr.children, function (c) {
        return inline(c).trim().replace(/\s+/g, ' ').replace(/\|/g, '\\|')
      }).join(' | ') + ' |'
    })
    if (!rows.length) return ''
    var cols = el.querySelector('tr').children.length
    rows.splice(1, 0, '|' + ' --- |'.repeat(cols))
    return rows.join('\n')
  }

  function block(el) {
    var tag = el.tagName
    var cls = el.classList
    if (cls.contains('page-menu') || cls.contains('source-toolbox') || cls.contains('mermaid') || cls.contains('page-footer') || cls.contains('toc') || tag === 'NAV' || tag === 'ASIDE') return ''
    if (/^H[1-6]$/.test(tag)) return '#'.repeat(+tag[1]) + ' ' + inline(el).trim()
    if (tag === 'P') return inline(el).trim()
    if (tag === 'UL' || tag === 'OL') return list(el, 0)
    if (tag === 'PRE') {
      var code = el.querySelector('code')
      return '```' + ((code && code.getAttribute('data-lang')) || '') + '\n' + el.textContent.replace(/\n$/, '') + '\n```'
    }
    if (tag === 'TABLE') return table(el)
    if (tag === 'IMG') return inline(el.parentNode)
    if (cls.contains('prompt') && cls.contains('listingblock')) {
      var name = el.querySelector('.prompt-fold span, :scope > .title')
      return (name ? '**' + name.textContent.trim() + '**\n\n' : '') + '```\n' + el.querySelector('pre').textContent.replace(/\n$/, '') + '\n```'
    }
    if (cls.contains('tabs')) {
      return Array.prototype.map.call(el.querySelectorAll(':scope > .content > .tablist li'), function (tab) {
        var panel = el.querySelector('#' + CSS.escape(tab.getAttribute('aria-controls') || tab.id + '--panel'))
        return '**' + tab.textContent.trim() + '**\n\n' + blocks(panel)
      }).join('\n\n')
    }
    if (cls.contains('admonitionblock')) {
      var kind = (el.className.match(/admonitionblock (\w+)/) || [])[1] || 'note'
      var body = blocks(el.querySelector('td.content'))
      return body.split('\n').map(function (l, i) {
        return '> ' + (i === 0 ? '**' + kind[0].toUpperCase() + kind.slice(1) + ':** ' : '') + l
      }).join('\n').replace(/> $/gm, '>')
    }
    if (cls.contains('imageblock')) {
      var img = el.querySelector('img')
      var cap = el.querySelector('.title')
      return img ? '![' + (img.getAttribute('alt') || '') + '](' + abs(img.getAttribute('src')) + ')' + (cap ? '\n\n_' + cap.textContent.trim() + '_' : '') : ''
    }
    if (tag === 'DL') {
      return Array.prototype.map.call(el.children, function (c) {
        return c.tagName === 'DT' ? '**' + inline(c).trim() + '**' : blocks(c)
      }).join('\n\n')
    }
    if (cls.contains('title') && el.parentNode !== doc) return '**' + el.textContent.trim() + '**'
    return blocks(el)
  }

  function blocks(root) {
    if (!root) return ''
    if (!root.querySelector(':scope > :is(div, p, ul, ol, pre, table, dl, h2, h3, h4, h5, h6)')) return inline(root).trim()
    return Array.prototype.map.call(root.children, block).filter(Boolean).join('\n\n')
  }

  function toMarkdown() {
    var desc = document.querySelector('meta[name=description]')
    var head = '# ' + title.textContent.trim() + (desc ? '\n\n' + desc.getAttribute('content') : '')
    var body = Array.prototype.filter.call(doc.children, function (c) { return c !== title }).map(block).filter(Boolean).join('\n\n')
    return (head + '\n\n' + body).replace(/\n{3,}/g, '\n\n').trim() + '\n'
  }
})()
