// Renders the window.open() test controls into #qa-opener. Runs in the
// top-level test page and in the (possibly sandboxed) opener iframes.
(_ => {
  const W = window
  const D = W.document
  const QA = W.QA_WINDOW_OPEN

  const containerElm = D.getElementById('qa-opener')
  const isTop = W === W.top
  const myHost = W.location.host
  // The top-level page opens the other site; iframes (which are already the
  // other site) open their own site.
  const targetHost = isTop ? QA.otherHost(myHost) : myHost
  const scriptBase = 'https://' + myHost

  const openerCanvas = QA.canvasHash()
  const timeoutMs = 4000
  const pending = Object.create(null)

  const cellOutput = (cellElm, lines) => {
    const listElm = cellElm.querySelector('ul')
    listElm.textContent = ''
    for (const [label, value, status] of lines) {
      const itemElm = D.createElement('li')
      if (status) {
        const badgeElm = D.createElement('span')
        badgeElm.className = 'badge mr-1 badge-' + status
        badgeElm.textContent = status === 'success' ? '✓' : '✗'
        itemElm.appendChild(badgeElm)
      }
      const labelElm = D.createElement('strong')
      labelElm.textContent = label + ': '
      itemElm.appendChild(labelElm)
      itemElm.appendChild(D.createTextNode(value))
      listElm.appendChild(itemElm)
    }
  }

  const render = entry => {
    const { report } = entry
    const lines = []
    if (entry.openError) {
      lines.push(['window.open()', entry.openError, 'danger'])
    }
    if (entry.writeError) {
      lines.push(['Write into about:blank', entry.writeError, 'danger'])
    }
    if (entry.hello) {
      lines.push(['Popup → opener', 'received (origin ' + entry.hello + ')',
        'success'])
    } else if (entry.done) {
      if (entry.writeError) {
        lines.push(['Popup → opener',
          'n/a, no script could be put in the new window'])
      } else {
        lines.push(['Popup → opener', 'nothing received', 'danger'])
      }
    }
    if (entry.pong) {
      lines.push(['Opener → popup', 'received (origin ' + entry.pong + ')',
        'success'])
    } else if (entry.done) {
      if (entry.hello) {
        lines.push(['Opener → popup', 'no reply', 'danger'])
      } else {
        lines.push(['Opener → popup',
          'n/a, nothing in the new window to receive it'])
      }
    }
    if (report) {
      let farblingStatus
      if (report.farbling.startsWith('Matches')) {
        farblingStatus = 'success'
      } else if (report.farbling.startsWith('DIFFERS')) {
        farblingStatus = 'danger'
      }
      lines.push(['Opened window origin', report.origin])
      lines.push(['Opened window URL', report.url])
      lines.push(['Storage', report.storage])
      lines.push(['Farbling', report.farbling, farblingStatus])
      lines.push(['Canvas hash', report.canvas +
        (report.canvas === openerCanvas
          ? ' (same as this opener)'
          : ' (different from this opener)')])
    }
    if (!entry.done && !entry.hello) {
      lines.push(['Status', 'waiting…'])
    }
    cellOutput(entry.cellElm, lines)
  }

  const finish = id => {
    const entry = pending[id]
    if (!entry || entry.done) {
      return
    }
    entry.done = true
    render(entry)
  }

  W.addEventListener('message', event => {
    const { type, id, report } = event.data || {}
    const entry = pending[id]
    if (!entry || event.source !== entry.win) {
      return
    }
    if (type === 'qa-window-open-hello') {
      entry.hello = event.origin
      entry.report = report
      render(entry)
      entry.win.postMessage({ type: 'qa-window-open-ping', id }, '*')
    } else if (type === 'qa-window-open-pong') {
      entry.pong = event.origin
      finish(id)
    }
  }, false)

  const scriptTag = src => '<script src="' + scriptBase + src + '"><' +
    '/script>'

  // 'inherited-inline' only runs inline script in the new window.
  // 'inherited-external' loads the same code from external scripts.
  const popupHtml = (id, kind) => {
    let scripts
    if (kind === 'inherited-inline') {
      scripts = '<script>' + QA.inlinePopupScript(id) + '<' + '/script>'
    } else {
      scripts = '<script>window.QA_WINDOW_OPEN_ID = ' + JSON.stringify(id) +
        '<' + '/script>' +
        scriptTag('/static/js/frames/window-open-common.js') +
        scriptTag('/static/js/frames/window-open-popup.js')
    }
    return '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
      '<title>window.open() test (about:blank)</title></head><body>' +
      '<h1>about:blank written by the opener</h1><div id="qa-popup"></div>' +
      scripts + '</body></html>'
  }

  const runTest = (cellElm, kind, disposition) => {
    const id = Math.random().toString(36).slice(2)
    const entry = { cellElm }
    pending[id] = entry
    const features = disposition === 'popup' ? 'popup,width=560,height=640' : ''
    const isInherited = kind.startsWith('inherited')
    const url = isInherited
      ? 'about:blank'
      : 'https://' + targetHost + '/frames/window-open-popup.html#id=' + id

    try {
      entry.win = W.open(url, '_blank', features)
      if (!entry.win) {
        entry.openError = 'returned null (popup blocked?)'
      }
    } catch (e) {
      entry.openError = String(e)
    }

    if (entry.win && isInherited) {
      try {
        const doc = entry.win.document
        doc.open()
        doc.write(popupHtml(id, kind))
        doc.close()
      } catch (e) {
        entry.writeError = e.name + ': opener cannot access the new document'
      }
    }

    render(entry)
    W.setTimeout(_ => finish(id), timeoutMs)
  }

  const addContextInfo = _ => {
    const seedResult = QA.readSeed()
    const infoElm = D.createElement('p')
    infoElm.className = 'small mb-2'
    const parts = [
      ['This opener', (isTop ? 'top-level' : 'iframe') + ', origin ' + W.origin],
      ['Storage', QA.describeStorage(seedResult)],
      ['Canvas hash', openerCanvas],
      ['Standard URLs open', targetHost]
    ]
    for (const [label, value] of parts) {
      const labelElm = D.createElement('strong')
      labelElm.textContent = label + ': '
      infoElm.appendChild(labelElm)
      infoElm.appendChild(D.createTextNode(value))
      infoElm.appendChild(D.createElement('br'))
    }
    containerElm.appendChild(infoElm)
  }

  const buildTable = _ => {
    const tableElm = D.createElement('table')
    tableElm.className = 'table table-sm table-bordered mb-0'
    const headElm = tableElm.createTHead().insertRow()
    for (const text of ['', 'Popup window', 'Standard tab']) {
      const thElm = D.createElement('th')
      thElm.textContent = text
      headElm.appendChild(thElm)
    }
    const bodyElm = tableElm.createTBody()
    const rows = [
      ['standard', 'Standard (' + targetHost + ')'],
      ['inherited-inline', 'Inherited origin (about:blank), inline script'],
      ['inherited-external',
        'Inherited origin (about:blank), external script']
    ]
    for (const [kind, label] of rows) {
      const rowElm = bodyElm.insertRow()
      const thElm = D.createElement('th')
      thElm.scope = 'row'
      thElm.textContent = label
      rowElm.appendChild(thElm)
      for (const disposition of ['popup', 'tab']) {
        const cellElm = rowElm.insertCell()
        const buttonElm = D.createElement('button')
        buttonElm.type = 'button'
        buttonElm.className = 'btn btn-sm btn-primary'
        buttonElm.textContent = 'Open'
        buttonElm.addEventListener('click', _ => {
          runTest(cellElm, kind, disposition)
        }, false)
        cellElm.appendChild(buttonElm)
        const listElm = D.createElement('ul')
        listElm.className = 'list-unstyled small mb-0 mt-1'
        cellElm.appendChild(listElm)
      }
    }
    containerElm.appendChild(tableElm)
  }

  addContextInfo()
  buildTable()
})()
