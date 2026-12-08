(_ => {
  const QA = window.QA_WINDOW_OPEN
  const container = document.getElementById('qa-opener')
  const isTop = window === window.top
  const targetSite = isTop ? QA.otherSite(window.origin) : window.location.origin
  const pending = new Map()

  const line = (list, label, text) => {
    const item = document.createElement('li')
    const heading = document.createElement('strong')
    heading.textContent = label + ': '
    item.append(heading, text)
    list.appendChild(item)
  }

  const finish = (child, status) => {
    const run = pending.get(child)
    clearTimeout(run.timer)
    pending.delete(child)
    run.button.disabled = false
    if (run.iframeMarker) {
      try {
        window.localStorage.removeItem(QA.iframeKey(run.iframeMarker))
      } catch (error) {
        line(run.list, 'Iframe marker cleanup', error.name)
      }
    }
    if (status) line(run.list, 'Status', status)
  }

  window.addEventListener('pagehide', () => {
    for (const child of pending.keys()) finish(child, 'Run interrupted')
  })

  window.addEventListener('message', event => {
    const run = pending.get(event.source)
    if (!run || !QA.isTestOrigin(event.origin)) return

    if (event.data?.type === 'qa-window-open-ready') {
      line(run.list, 'Opened window → opener', 'Received; sender: ' + event.origin)
      event.source.postMessage({
        type: 'qa-window-open-probe', iframeMarker: run.iframeMarker
      }, QA.targetOrigin(event.origin))
    } else if (event.data?.type === 'qa-window-open-result') {
      // The reply's event.origin is the child's. Use what the child received.
      line(run.list, 'Opener → opened window', 'Received; sender: ' + event.data.senderAtChild)
      line(run.list, 'Opened document origin', event.origin)
      line(run.list, 'Opened document URL', event.data.documentURL)
      line(run.list, 'Opened document localStorage', event.data.storage)
      finish(event.source)
    }
  })

  const runTest = (button, list, url, features) => {
    list.replaceChildren()
    let child
    try {
      child = window.open(url, '_blank', features)
    } catch (error) {
      line(list, 'Not measured', 'window.open() threw ' + error.name)
      return
    }
    if (!child) {
      line(list, 'Not measured', 'window.open() did not return a window handle.')
      return
    }
    button.disabled = true
    const run = { button, list }
    pending.set(child, run)
    if (!isTop) {
      // A distinct key per click lets multiple tests run in the same iframe.
      const id = window.crypto.getRandomValues(new Uint32Array(4)).join('-')
      try {
        window.localStorage.setItem(QA.iframeKey(id), '1')
        run.iframeMarker = id
        line(list, 'Opener iframe localStorage', QA.describeStorage(id))
      } catch (error) {
        line(list, 'Opener iframe localStorage', 'Marker write threw ' + error.name)
      }
    }
    if (url === 'about:blank') {
      // Install the same listener as the URL case without rewriting the document.
      try {
        const doc = child.document
        for (const file of ['window-open-common.js', 'window-open-popup.js']) {
          const script = doc.createElement('script')
          script.async = false
          script.src = window.location.origin + '/static/js/frames/' + file
          doc.head.appendChild(script)
        }
      } catch (error) {
        finish(child, 'Not measured: the opener could not install the listener (' + error.name + ').')
        return
      }
    }
    run.timer = window.setTimeout(() => finish(child, 'Timed out waiting for a response.'), 10000)
  }

  const info = document.createElement('p')
  info.textContent = `Opener origin: ${window.origin}. localStorage: ${QA.describeStorage()}.`
  container.appendChild(info)

  const table = document.createElement('table')
  table.className = 'table table-sm table-bordered'
  const header = table.createTHead().insertRow()
  for (const label of ['Document to open', 'Popup window', 'Standard tab']) {
    const col = document.createElement('th')
    col.scope = 'col'
    col.textContent = label
    header.appendChild(col)
  }
  const body = table.createTBody()
  for (const [label, url] of [
    ['Standard URL (' + targetSite + ')', targetSite + '/frames/window-open-popup.html'],
    ['Initial about:blank', 'about:blank']
  ]) {
    const row = body.insertRow()
    const title = document.createElement('th')
    title.scope = 'row'
    title.textContent = label
    row.appendChild(title)
    for (const features of ['popup,width=560,height=640', '']) {
      const cell = row.insertCell()
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'btn btn-sm btn-primary'
      button.textContent = 'Open'
      const list = document.createElement('ul')
      list.className = 'list-unstyled small mt-1'
      list.setAttribute('aria-live', 'polite')
      button.addEventListener('click', () => runTest(button, list, url, features))
      cell.append(button, list)
    }
  }
  container.appendChild(table)
})()
