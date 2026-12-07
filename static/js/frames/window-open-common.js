// Shared code for /storage/window-open.html, its opener frames, and the
// windows they open. Deliberately does not depend on site.js, since site.js
// does not run in opaque (sandboxed) documents.
//
// Both functions below must stay self-contained (no references to outer
// variables), because their source is also written inline into about:blank
// windows via Function.prototype.toString().
(_ => {
  const W = window

  const helpers = W => {
    const hosts = ['dev-pages.bravesoftware.com', 'dev-pages.brave.software']
    const seedKey = 'qa-window-open-seed'

    const otherHost = host => host === hosts[0] ? hosts[1] : hosts[0]

    // Draws a fixed image and hashes the pixels. Brave's farbling changes
    // the result per top-level site, so two documents that Shields treats as
    // the same site produce the same hash.
    const canvasHash = _ => {
      try {
        const canvas = W.document.createElement('canvas')
        canvas.width = 200
        canvas.height = 50
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#f60'
        ctx.fillRect(10, 10, 100, 30)
        ctx.fillStyle = '#069'
        ctx.font = '16px Arial'
        ctx.fillText('farble?', 5, 30)
        const data = ctx.getImageData(0, 0, 200, 50).data
        let hash = 0
        for (let i = 0; i < data.length; i++) {
          hash = (hash * 31 + data[i]) | 0
        }
        return (hash >>> 0).toString(16)
      } catch (e) {
        return 'error: ' + e.name
      }
    }

    // Returns { state: 'blocked' | 'empty' | 'found', seed?, error? }
    const readSeed = _ => {
      let raw
      try {
        raw = W.localStorage.getItem(seedKey)
      } catch (e) {
        return { state: 'blocked', error: e.name }
      }
      if (raw === null) {
        return { state: 'empty' }
      }
      try {
        return { state: 'found', seed: JSON.parse(raw) }
      } catch (_) {
        return { state: 'empty' }
      }
    }

    const writeSeed = _ => {
      const seed = {
        host: W.location.host,
        canvas: canvasHash(),
        time: new Date().toISOString()
      }
      W.localStorage.setItem(seedKey, JSON.stringify(seed))
      return seed
    }

    const describeStorage = seedResult => {
      switch (seedResult.state) {
        case 'blocked':
          return 'No storage (' + seedResult.error + ')'
        case 'empty':
          return 'Partitioned / not seeded (no first-party value visible)'
        case 'found':
          return 'Top-level, unpartitioned (sees first-party value set on ' +
            seedResult.seed.host + ')'
      }
    }

    return { canvasHash, describeStorage, otherHost, readSeed, writeSeed }
  }

  // Runs in the opened window: reports its state to the opener and answers
  // the opener's message.
  const popupMain = (W, QA, id, scriptKind) => {
    const D = W.document
    const seedResult = QA.readSeed()
    const canvas = QA.canvasHash()
    let farbling = 'Unknown (no first-party value visible to compare with)'
    if (seedResult.state === 'found') {
      farbling = seedResult.seed.canvas === canvas
        ? 'Matches a top-level ' + seedResult.seed.host + ' page'
        : 'DIFFERS from a top-level ' + seedResult.seed.host + ' page'
    }

    const report = {
      origin: W.origin,
      url: W.location.href,
      scripts: scriptKind,
      storage: QA.describeStorage(seedResult),
      canvas,
      farbling
    }

    const outElm = D.getElementById('qa-popup') || D.body
    const show = (label, value) => {
      const rowElm = D.createElement('p')
      const labelElm = D.createElement('strong')
      labelElm.textContent = label + ': '
      rowElm.appendChild(labelElm)
      rowElm.appendChild(D.createTextNode(String(value)))
      outElm.appendChild(rowElm)
    }
    for (const [label, value] of Object.entries(report)) {
      show(label, value)
    }

    if (!W.opener) {
      show('window.opener', 'null, cannot message the opener')
      return
    }

    W.addEventListener('message', event => {
      if (event.source !== W.opener) {
        return
      }
      const { type, id: msgId } = event.data || {}
      if (type !== 'qa-window-open-ping' || msgId !== id) {
        return
      }
      show('Message from opener', 'received (origin ' + event.origin + ')')
      W.opener.postMessage({
        type: 'qa-window-open-pong',
        id,
        openerOrigin: event.origin
      }, '*')
    }, false)

    W.opener.postMessage({ type: 'qa-window-open-hello', id, report }, '*')
    show('Message to opener', 'sent')
  }

  // Script source that runs popupMain() without loading any external script.
  const inlinePopupScript = id => '(' + popupMain.toString() + ')(window, (' +
    helpers.toString() + ')(window), ' + JSON.stringify(id) + ', "inline only")'

  W.QA_WINDOW_OPEN = Object.assign(helpers(W), { popupMain, inlinePopupScript })
})()
