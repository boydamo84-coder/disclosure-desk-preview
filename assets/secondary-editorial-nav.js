/* Public editorial pages use the same destination dock as Home. */
(() => {
  'use strict';
  const page = location.pathname.replace(/\.html$/, '');
  if (document.getElementById('ddWebSecondaryNav') || document.getElementById('ddAndroidEditorialNav')) return;
  const nav = document.createElement('nav');
  nav.id = 'ddWebSecondaryNav';
  nav.className = 'dd-web-editorial-nav';
  nav.setAttribute('aria-label', 'App navigation');
  const rail = document.createElement('div');
  rail.className = 'nav-inner';
  const tabs = [
    ['homePage', 'Home'], ['discover', 'News'], ['archivePage', 'Archive'], ['originalResearchPage', 'Research'],
    ['peopleDirectory', 'Who’s Who'], ['researchStudio', 'W.NE'], ['mapPage', 'Map'],
    ['clips', 'Videos'], ['livePage', 'LIVE'], ['boards', 'Boards'], ['witness', 'Witness'],
    ['discussionsPage', 'Discussions'], ['researchGear', 'Research Gear'], ['watchRead', 'Watch & Read'], ['chatPage', 'Chat'],
    ['profilePage', 'Profile'], ['hub', 'Help'],
  ];
  const researchPage = page === '/research-tools/sky/what-was-in-the-sky' || /^\/(?:first-investigation|investigations|research-collaborations|pursue|foia-tracker|rendlesham-forest-1980|roswell-1947|sources|project-blue-book|nasa-uap-study|pentagon-navy-video-referral|foia-whs-27-f-0917|foia-pentagon-25-f-3215|uss-nimitz-2004|japan-airlines-1628|trans-en-provence-1981|uk-ufo-desk-closure|nara-uap-bulk-records|uap-congressional-hearings|aaro-uap-reports|go-fast-2015|socorro-1964|uss-jackson-2023)$/.test(page);
  const current = page.startsWith('/people/') ? 'peopleDirectory' : researchPage ? 'originalResearchPage' : ({
    '/who-is-who': 'peopleDirectory',
    '/nasa-mike-gold': 'peopleDirectory',
    '/david-fravor-hearing': 'peopleDirectory',
    '/world-uap-programmes': 'peopleDirectory',
    '/research-edition': 'researchStudio',
    '/guide': 'hub',
    '/research-gear': 'researchGear',
  })[page];

  function openTab(id) {
    if (id === 'researchGear') { if(page !== '/research-gear')location.assign('/research-gear'); else document.querySelector('main')?.scrollIntoView({block:'start'}); return; }
    if (id === 'peopleDirectory') {
      if (page !== '/who-is-who') { location.assign('/who-is-who'); return; }
      const profile = document.getElementById('personProfile');
      if (profile && !profile.classList.contains('hidden') && typeof window.DDPeopleDirectoryBack === 'function') {
        window.DDPeopleDirectoryBack();
      } else document.getElementById('directoryPage')?.scrollIntoView({block: 'start'});
      return;
    }
    location.assign(id==='homePage'?'/':id==='discover'?'/news':'/?dd_tab=' + encodeURIComponent(id));
  }

  const dock = window.DDSiteDock;
  for (const [id, label] of tabs) {
    const tab = dock.makeTab(id, label, () => openTab(id));
    if (current === id) {
      tab.classList.add('active');
      tab.setAttribute('aria-current', 'page');
    }
    if (id === 'peopleDirectory') tab.setAttribute('aria-label', 'Who’s Who in Disclosure');
    rail.append(tab);
  }
  nav.append(rail);
  document.body.append(nav);
  document.body.classList.add('dd-web-secondary-nav');
  dock.mount(nav, openTab);
  const editing = el => el?.matches('input:not([type=radio]):not([type=checkbox]):not([type=button]):not([type=submit]),textarea,select,[contenteditable=true]') ||
    el?.closest('[contenteditable=true]');
  // Keep the mobile dock hidden until a tap that blurs an input has finished.
  // Restoring it on mousedown/focusin can cover the original button before click.
  let restoreTimer;
  const activePointers = new Set();
  function syncKeyboard() {
    clearTimeout(restoreTimer);
    if (editing(document.activeElement)) {
      document.body.classList.add('dd-web-keyboard-open');
      return;
    }
    if (!document.body.classList.contains('dd-web-keyboard-open') || activePointers.size) return;
    restoreTimer = setTimeout(() => {
      if (!editing(document.activeElement) && !activePointers.size) document.body.classList.remove('dd-web-keyboard-open');
    }, 200);
  }
  document.addEventListener('pointerdown', event => {
    activePointers.add(event.pointerId);
    clearTimeout(restoreTimer);
  }, true);
  function releasePointer(event) { activePointers.delete(event.pointerId); syncKeyboard(); }
  document.addEventListener('pointerup', releasePointer, true);
  document.addEventListener('pointercancel', releasePointer, true);
  window.addEventListener('blur', () => { activePointers.clear(); syncKeyboard(); });
  document.addEventListener('focusin', syncKeyboard);
  document.addEventListener('focusout', () => setTimeout(syncKeyboard, 0));
})();
