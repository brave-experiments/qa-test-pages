// Runs in windows opened by window-open-opener.js, either from
// /frames/window-open-popup.html or from an about:blank window that the
// opener writes into.
(_ => {
  const W = window
  const id = W.QA_WINDOW_OPEN_ID ||
    new URLSearchParams(W.location.hash.slice(1)).get('id')
  W.QA_WINDOW_OPEN.popupMain(W, W.QA_WINDOW_OPEN, id, 'external')
})()
