(_ => {
  const sites = ['https://dev-pages.bravesoftware.com', 'https://dev-pages.brave.software']
  const firstPartyKey = 'qa-window-open:first-party'
  const iframeKey = id => 'qa-window-open:iframe:' + id

  const describeStorage = iframeMarker => {
    try {
      const firstParty = window.localStorage.getItem(firstPartyKey) === window.origin
      const results = ['First-party marker: ' + (firstParty ? 'visible' : 'not visible')]
      if (iframeMarker) {
        const nested = window.localStorage.getItem(iframeKey(iframeMarker)) === '1'
        results.push('opener iframe marker: ' + (nested ? 'visible' : 'not visible'))
      }
      return results.join('; ')
    } catch (error) {
      return 'Read threw ' + error.name
    }
  }

  window.QA_WINDOW_OPEN = {
    firstPartyKey,
    iframeKey,
    describeStorage,
    otherSite: origin => sites.find(site => site !== origin),
    isTestOrigin: origin => origin === 'null' || sites.includes(origin),
    targetOrigin: origin => origin === 'null' ? '*' : origin
  }
})()
