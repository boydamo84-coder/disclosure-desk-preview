(() => {
  'use strict';
  const source = 'https://www.war.gov/medialink/ufo/docs-112026-release-08/DOW-UAP-D172-BAASS_Ten_Month_Report_July-2009.pdf';
  // Preserve older Disclosure Desk page links without presenting an empty reader.
  const legacy = document.getElementById('official-pdf');
  function sourceUrl() {
    const page = new URLSearchParams(location.hash.slice(1)).get('page');
    const pageNumber = legacy && /^[1-9]\d{0,2}$/.test(page || '') && Number(page) <= 538 ? page : '';
    const url = source + (pageNumber ? '#page=' + pageNumber : '');
    if (legacy) {
      legacy.href = url;
      legacy.textContent = pageNumber ? 'Open official PDF at page ' + pageNumber + ' ↗' : 'Open / download official PDF ↗';
    }
    return url;
  }
  sourceUrl();
  window.addEventListener('hashchange', sourceUrl);
  document.addEventListener('click', async event => {
    const button = event.target.closest('[data-baass-share]');
    if (!button) return;
    const url = sourceUrl();
    const status = button.closest('[data-baass-release]')?.querySelector('[data-baass-status]');
    if (navigator.share) {
      try {
        await navigator.share({title: 'BAASS Ten Month Report', text: 'Source shared via Disclosure Desk', url});
        if (status) status.textContent = 'PDF link shared.';
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      if (status) status.textContent = 'Official PDF link copied.';
    } catch {
      if (status) {
        status.textContent = 'Copy the official PDF address: ';
        const field = document.createElement('input');
        field.type = 'text';
        field.readOnly = true;
        field.value = url;
        field.setAttribute('aria-label', 'Official PDF address');
        field.style.maxWidth = '100%';
        status.append(field);
        field.select();
      }
    }
  });
})();
