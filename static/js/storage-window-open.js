(_ => {
  const status = document.getElementById('seed-status')
  if (window !== window.top) {
    status.textContent = 'Visit this page at the top level to set the first-party marker.'
    return
  }
  try {
    window.localStorage.setItem(window.QA_WINDOW_OPEN.firstPartyKey, window.origin)
    status.textContent = 'First-party localStorage marker set on ' + window.origin + '.'
  } catch (error) {
    status.className = 'alert alert-danger small'
    status.textContent = 'Could not set the first-party marker: ' + error.name
  }
})()
