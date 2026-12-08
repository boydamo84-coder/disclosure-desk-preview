/* Shared web dock. Existing Home tab nodes keep their handlers and badge mounts. */
(() => {
  'use strict';

  const primary = ['homePage', 'discover', 'archivePage', 'originalResearchPage', 'peopleDirectory', 'researchStudio'];
  const icons = {
    homePage: 'M3 11 12 3l9 8M5 10v10h5v-6h4v6h5V10',
    discover: 'M4 5h16v14H4zM8 9h3v4H8zM14 9h3m-3 4h3m-9 3h9',
    archivePage: 'M4 8h16v12H4zM3 4h18v4H3zM9 12h6',
    originalResearchPage: 'M16 16l4 4M11 17a6 6 0 1 1 0-12 6 6 0 0 1 0 12z',
    researchGear: 'M3 9h18v11H3zM8 9V5h8v4M3 13h18M10 13v2h4v-2',
    peopleDirectory: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2',
    researchStudio: 'M4 20l1-5L16 4l4 4L9 19zM13 7l4 4m-5 9h8',
    mapPage: 'M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 0 1 14 0zM14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
    clips: 'M3 5h18v14H3zM10 9l5 3-5 3z',
    livePage: 'M8 8a6 6 0 0 0 0 8m8-8a6 6 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14M12 11v2',
    boards: 'M4 4h16v16H4zM8 8h8m-8 4h3m2 0h3m-8 4h8',
    witness: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
    discussionsPage: 'M4 4h16v11H9l-5 4zM8 8h8m-8 3h6',
    watchRead: 'M3 5h6l3 2 3-2h6v13h-6l-3 2-3-2H3zM12 7v13',
    chatPage: 'M20 11.5a8 8 0 0 1-8 8 9 9 0 0 1-3.5-.8L4 20l1.3-4.2a8 8 0 1 1 14.7-4.3z',
    profilePage: 'M20 12A8 8 0 1 1 4 12a8 8 0 0 1 16 0zM8 17a4 4 0 0 1 8 0m-2-7a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
    hub: 'M20 12A8 8 0 1 1 4 12a8 8 0 0 1 16 0zM10 10a2 2 0 1 1 3 1.7c-.8.5-1 1-1 1.3m0 2v.5',
    cases: 'M3 7h7l2 2h9v10H3zM3 7V5h7l2 2h7v2',
    rabbitHole: 'M6 6h12M7 10h10m-8 4h6m-4 4h2M12 18v3',
    resources: 'M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6',
    podcasts: 'M4 13v-2a8 8 0 0 1 16 0v2M4 13h4v6H4zm12 0h4v6h-4z',
    about: 'M20 12A8 8 0 1 1 4 12a8 8 0 0 1 16 0zM12 11v6m0-10v.5',
    more: 'M5 12h.5m6.5 0h.5m6.5 0h.5',
  };
  const additional = [
    ['cases', 'Case Files'], ['rabbitHole', 'Rabbit Hole'], ['resources', 'Documents'],
    ['podcasts', 'Podcasts'], ['about', 'About'],
  ];

  const key='dd-web-dock-order-v1';
  const labels={homePage:'Home',discover:'News',archivePage:'Archive',originalResearchPage:'Research',peopleDirectory:'Who’s Who',researchStudio:'W.NE',mapPage:'Map',clips:'Videos',livePage:'LIVE',boards:'Boards',witness:'Witness',discussionsPage:'Discussions',researchGear:'Research Gear',watchRead:'Watch & Read',chatPage:'Chat',profilePage:'Profile',hub:'Help',cases:'Case Files',rabbitHole:'Rabbit Hole',resources:'Documents',podcasts:'Podcasts',communityResearchPage:'Community Research',about:'About'};
  function sanitize(value){
    const chosen=Array.isArray(value)?value.filter((id,index,array)=>id!=='homePage'&&Object.prototype.hasOwnProperty.call(labels,id)&&array.indexOf(id)===index).slice(0,5):[];
    return ['homePage',...chosen,...primary.filter(id=>id!=='homePage'&&!chosen.includes(id))].slice(0,6);
  }
  function readOrder(){try{return sanitize(JSON.parse(localStorage.getItem(key)||'null'))}catch{return primary.slice()}}
  function availableOrder(available,order=readOrder()){
    const ids=new Set(available);
    return [...new Set([...order,...primary,...available])].filter(id=>ids.has(id)).slice(0,6);
  }
  function saveOrder(order){try{localStorage.setItem(key,JSON.stringify(sanitize(order)));return true}catch{return false}}
    function addIcon(button, id) {
    const glyph = icons[id];
    if (!glyph) return;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', glyph);
    svg.append(path);
    const icon = button.querySelector('.ico') || (button.dataset.homeIcon&&button.querySelector(':scope > span')) || document.createElement('span');
    icon.className = 'ico';
    icon.setAttribute('aria-hidden', 'true');
    icon.replaceChildren(svg);
    button.prepend(icon);
  }

  function makeTab(id, label, action) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'tab';
    tab.dataset.tab = id;
    tab.textContent = label;
    tab.addEventListener('click', action);
    return tab;
  }

  function mount(nav, action) {
    const rail = nav.querySelector('.nav-inner');
    if (!rail || nav.classList.contains('dd-site-dock')) return;
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'tab dd-dock-more';
    trigger.textContent = 'More';
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-haspopup', 'dialog');
    addIcon(trigger, 'more');

    const dialog = document.createElement('dialog');
    dialog.id = 'ddDockMore';
    dialog.className = 'dd-dock-dialog';
    dialog.setAttribute('aria-labelledby', 'ddDockMoreTitle');
    trigger.setAttribute('aria-controls', dialog.id);
    dialog.innerHTML = '<div class="dd-dock-panel"><div class="dd-dock-heading"><h2 id="ddDockMoreTitle">More destinations</h2><button type="button" data-dd-dock-close>Close</button></div><a class="dd-dock-search" href="/search">Search the Desk</a><section class="dd-dock-research-tools" aria-labelledby="ddDockResearchTitle"><h3 id="ddDockResearchTitle">Research tools</h3><a class="dd-dock-search" data-dd-sky-link href="/research-tools/sky/what-was-in-the-sky.html">What Was in the Sky?</a></section><section class="dd-dock-research-tools dd-dock-arcade-tools" aria-label="After hours"><h3>After hours · Entertainment</h3><a class="dd-dock-search" href="/uap-escape-earth">🛸 UAP: Escape Earth</a></section><button type="button" class="dd-dock-customize" aria-expanded="false" aria-controls="ddDockCustomize">⚙ Customise tabs</button><div id="ddDockCustomize" class="dd-dock-customize-panel" hidden><p class="dd-dock-customize-help">Home stays first. Choose five more tabs, and move them up or down to change their order. Other destinations remain in More.</p><ol class="dd-dock-slot-list" aria-label="Visible navigation order"></ol><p class="dd-dock-save-status" role="status"></p><div class="dd-dock-customize-actions"><button type="button" data-dd-reset>Reset defaults</button><button type="button" data-dd-cancel>Cancel</button><button type="button" data-dd-save>Save tabs</button></div></div><div class="dd-dock-links"></div></div>';
    const destinations=dialog.querySelector('.dd-dock-links'),close=dialog.querySelector('[data-dd-dock-close]');
    const researchTools=dialog.querySelector('.dd-dock-research-tools'),arcadeTools=dialog.querySelector('.dd-dock-arcade-tools');
    const customize=dialog.querySelector('.dd-dock-customize'),panel=dialog.querySelector('#ddDockCustomize'),slots=panel.querySelector('.dd-dock-slot-list'),saveStatus=panel.querySelector('.dd-dock-save-status');
    const seen=new WeakSet();let order=readOrder(),editing=null;
    function allTabs(){return [...rail.querySelectorAll(':scope > [data-tab]'),...destinations.querySelectorAll(':scope > [data-tab]')]}
    function available(){return allTabs().filter(t=>!t.hidden&&!t.classList.contains('hidden')).map(t=>t.dataset.tab)}
    function syncSelected(){trigger.classList.toggle('dd-dock-current',!!destinations.querySelector('[aria-current="page"]'))}
    function placeTabs(){
      const tabs=allTabs(),map=new Map(tabs.map(tab=>[tab.dataset.tab,tab]));
      for(const tab of tabs)if(!seen.has(tab)){addIcon(tab,tab.dataset.tab);seen.add(tab)}
      const visible=availableOrder(available(),order);
      const extra=tabs.filter(tab=>!visible.includes(tab.dataset.tab));
      for(const tab of extra)if(tab.parentElement!==destinations)destinations.append(tab);
      const desired=visible.map(id=>map.get(id)).filter(Boolean);
      for(let i=0;i<desired.length;i++){const current=rail.children[i];if(current!==desired[i])rail.insertBefore(desired[i],current||trigger)}
      if(trigger.parentElement!==rail||rail.lastElementChild!==trigger)rail.append(trigger);
      syncSelected();
    }
    function renderEditor(focusIndex,focusControl){
      const ids=available().filter(id=>id!=='homePage'),choices=editing.filter(id=>ids.includes(id));
      editing=[...new Set([...choices,...primary.filter(id=>id!=='homePage'&&ids.includes(id)),...ids])].slice(0,5);
      slots.replaceChildren();
      const fixed=document.createElement('li');fixed.className='dd-dock-fixed-slot';fixed.textContent='1. Home · fixed';slots.append(fixed);
      for(const [i,id] of editing.entries()){
        const li=document.createElement('li'),label=document.createElement('label'),sel=document.createElement('select');
        label.textContent=String(i+2)+'.';sel.setAttribute('aria-label','Tab position '+(i+2));sel.dataset.position=String(i);
        for(const optionId of ids){const opt=document.createElement('option');opt.value=optionId;opt.textContent=labels[optionId]||optionId;opt.disabled=optionId!==id&&editing.includes(optionId);sel.append(opt)}
        sel.value=id;sel.onchange=()=>{editing[i]=sel.value;renderEditor(i,'select')};label.append(sel);li.append(label);
        for(const [direction,step] of [['Up',-1],['Down',1]]){
          const b=document.createElement('button');b.type='button';b.textContent=step<0?'↑':'↓';b.setAttribute('aria-label','Move '+(labels[id]||id)+' '+direction.toLowerCase());b.dataset.move=direction;b.disabled=i+step<0||i+step>=editing.length;
          b.onclick=()=>{const j=i+step;[editing[i],editing[j]]=[editing[j],editing[i]];renderEditor(j,direction)};
          li.append(b);
        }
        slots.append(li);
      }
      if(focusIndex!==undefined){const row=slots.children[focusIndex+1];const focus=focusControl==='select'?row?.querySelector('select'):row?.querySelector('[data-move="'+focusControl+'"]:not(:disabled)')||row?.querySelector('select');focus?.focus()}
    }
    function endEdit(){editing=null;panel.hidden=true;destinations.hidden=false;researchTools.hidden=false;arcadeTools.hidden=false;customize.setAttribute('aria-expanded','false');customize.focus({preventScroll:true})}
    customize.onclick=()=>{
      if(editing){endEdit();return}
      editing=availableOrder(available(),order).filter(id=>id!=='homePage');saveStatus.textContent='';panel.hidden=false;destinations.hidden=true;researchTools.hidden=true;arcadeTools.hidden=true;customize.setAttribute('aria-expanded','true');renderEditor();slots.querySelector('select')?.focus();
    };
    panel.querySelector('[data-dd-reset]').onclick=()=>{editing=primary.filter(id=>id!=='homePage');renderEditor();saveStatus.textContent='Default order restored. Save tabs to apply.'};
    panel.querySelector('[data-dd-cancel]').onclick=endEdit;
    panel.querySelector('[data-dd-save]').onclick=()=>{order=sanitize(editing);const saved=saveOrder(order);placeTabs();endEdit();if(!saved){customize.textContent='⚙ Customise tabs (saved for this visit)'}else customize.textContent='⚙ Customise tabs'};
    for(const [id,label] of additional){
      if(allTabs().some(tab=>tab.dataset.tab===id))continue;
      const tab=makeTab(id,label,()=>action(id));destinations.append(tab);
    }
    rail.append(trigger);nav.append(dialog);nav.classList.add('dd-site-dock');
    placeTabs();
    let pending=false;const schedule=()=>{if(pending)return;pending=true;queueMicrotask(()=>{pending=false;placeTabs()})};
    const observer=new MutationObserver(records=>{if(records.some(r=>r.type==='childList'||r.target.matches?.('[data-tab]')))schedule();syncSelected()});
    observer.observe(rail,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
    observer.observe(destinations,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','aria-current']});
    window.addEventListener('storage',event=>{if(event.key===key){order=readOrder();placeTabs()}});
    trigger.addEventListener('click', () => {
      if (dialog.open) return;
      dialog.showModal();
      trigger.setAttribute('aria-expanded', 'true');
      (destinations.querySelector('[aria-current="page"]') || close).focus();
    });
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target !== dialog && !event.target.closest('[data-tab], [data-dd-sky-link]')) return;
      if (!dialog.open) return;
      dialog.close();
    });
    dialog.addEventListener('close', () => {
      if(dialog.open)return;
      trigger.setAttribute('aria-expanded', 'false');
      editing=null;panel.hidden=true;destinations.hidden=false;researchTools.hidden=false;arcadeTools.hidden=false;customize.setAttribute('aria-expanded','false');
      if (document.activeElement === document.body || dialog.contains(document.activeElement)) trigger.focus({preventScroll: true});
    });
    window.addEventListener('popstate', () => { if (dialog.open) dialog.close(); });
  }

  window.DDSiteDock = {mount, makeTab, addIcon, readOrder, availableOrder};
  document.querySelectorAll('[data-home-icon]').forEach(button=>addIcon(button,button.dataset.homeIcon));
  const home = document.querySelector('#ddHomeDock');
  if (home) mount(home, id => window.ddUserNavigateTo?.(id));
})();
