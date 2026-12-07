(_ => {
  const QA = window.QA_WINDOW_OPEN
  const output = document.createElement('p')
  document.body.appendChild(output)

  const show = (storage, message) => {
    output.textContent = `Document origin: ${window.origin}. localStorage: ${storage}. ${message}`
  }
  if (!window.opener) {
    show(QA.describeStorage(), 'window.opener is null; no opener channel.')
    return
  }

  show(QA.describeStorage(), 'Waiting for a message from the opener.')
  window.addEventListener('message', event => {
    if (event.source !== window.opener || !QA.isTestOrigin(event.origin) ||
        event.data?.type !== 'qa-window-open-probe') return

    const storage = QA.describeStorage(event.data.iframeMarker)
    show(storage, 'Received a message from ' + event.origin + '.')
    window.opener.postMessage({
      type: 'qa-window-open-result',
      senderAtChild: event.origin,
      documentURL: window.location.href,
      storage
    }, QA.targetOrigin(event.origin))
  })
  // The opener can be opaque. The initial notification carries no test data.
  window.opener.postMessage({ type: 'qa-window-open-ready' }, '*')
})()
