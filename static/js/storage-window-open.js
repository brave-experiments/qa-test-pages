(_ => {
  const W = window
  const D = W.document
  const QA = W.QA_WINDOW_OPEN

  const statusElm = D.getElementById('seed-status')
  try {
    const seed = QA.writeSeed()
    statusElm.textContent = 'Saved first-party value for ' + seed.host +
      ' (canvas hash ' + seed.canvas + ') at ' + seed.time + '.'
  } catch (e) {
    statusElm.className = 'alert alert-danger small'
    statusElm.textContent = 'Could not save first-party value: ' + e
  }
})()
