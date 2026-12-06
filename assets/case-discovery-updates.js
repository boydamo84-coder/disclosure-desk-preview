(function (root, create) {
  const api = create();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DDDiscoveryUpdates = api;
})(globalThis, function () {
  'use strict';

  const statuses = {
    'awaiting-search':'Awaiting a successful search',
    'search-in-progress':'Further searches queued',
    'searched':'Search completed',
    'completed-with-errors':'Search completed with some provider failures',
    'needs-attention':'Search has encountered a provider failure'
  };
  const ids = /^[a-z0-9][a-z0-9-]{1,149}$/;
  const day = /^\d{4}-\d{2}-\d{2}$/;
  const payloadLimit = 2_000_000;
  const queryKeys = new Map([
    ['www.youtube.com',new Set(['v','t'])],
    ['www.loc.gov',new Set(['sp','st'])],
    ['catalog.archives.gov',new Set(['objectPage'])]
  ]);

  const checkDate = value => value === null || (typeof value === 'string' && day.test(value)
    && new Date(value + 'T00:00:00Z').toJSON()?.slice(0,10) === value);
  const keys = (value, allowed) => value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).every(key => allowed.includes(key));
  const label = (value, limit) => typeof value === 'string' && value.trim().length > 0 && value.length <= limit
    && !/[\x00-\x1f\x7f]/.test(value);

  function safeLink(value) {
    try {
      const u = new URL(value);
      if (u.protocol !== 'https:' || u.username || u.password || u.port || u.href.length > 1800
        || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname) || /\.(local|internal|localhost|test|invalid)$/i.test(u.hostname)) return null;
      if ([...u.searchParams].some(([key,arg]) => !queryKeys.get(u.hostname)?.has(key) || !/^[a-zA-Z0-9_-]{1,60}$/.test(arg))) return null;
      if (u.hash && !/^#page=[1-9]\d{0,4}$/.test(u.hash)) return null;
      return u.href;
    } catch { return null; }
  }

  function resource(item, connection) {
    const shared = ['title','url','publisher','date','discovered','kind'];
    return keys(item, connection ? shared.concat('reason','profileIds') : shared)
      && label(item.title,240) && safeLink(item.url) && (item.publisher === null || label(item.publisher,160))
      && checkDate(item.date) && typeof item.discovered === 'string' && checkDate(item.discovered)
      && label(item.kind,80)
      && (!connection || (label(item.reason,100) && Array.isArray(item.profileIds) && item.profileIds.length <= 20
        && item.profileIds.every(value => typeof value === 'string' && ids.test(value))));
  }

  function validate(index, canonicalIds) {
    if (!keys(index,['version','generatedOn','cases']) || index.version !== 1 || !checkDate(index.generatedOn)
      || !index.cases || typeof index.cases !== 'object' || Array.isArray(index.cases))
      throw Error('Invalid case discovery snapshot.');
    for (const [id,row] of Object.entries(index.cases)) {
      if (!ids.test(id) || (canonicalIds && !canonicalIds.has(id))
        || !keys(row,['lastSearch','status','pending','sources','connections','lastReview'])
        || !checkDate(row.lastSearch) || !checkDate(row.lastReview) || !Object.hasOwn(statuses,row.status)
        || !Number.isSafeInteger(row.pending) || row.pending < 0
        || !Array.isArray(row.sources) || row.sources.length > 15 || !row.sources.every(item => resource(item,false))
        || !Array.isArray(row.connections) || row.connections.length > 15 || !row.connections.every(item => resource(item,true)))
        throw Error('Invalid published case discovery row.');
    }
    return index;
  }

  // Version 2 uses only a small manifest and the case's deterministic bucket.
  // Each bucket is content-addressed; no arbitrary paths come from the manifest.
  const manifestLimit = 160000;
  const manifestPath = '/data/archive-research/discovery-status.json';
  const bucketPrefix = '/data/archive-research/discovery-status-';
  const bucketPattern = /^[0-9a-f]{2}$/;
  const hashPattern = /^[0-9a-f]{64}$/;
  function bucketKey(id) {
    if (typeof id !== 'string' || !ids.test(id)) throw Error('Invalid canonical case ID.');
    let hash = 2166136261;
    for (let i=0; i<id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i),16777619);
    return (hash & 255).toString(16).padStart(2,'0');
  }
  function validateManifest(manifest) {
    if (!keys(manifest,['version','generatedOn','buckets','caseCount']) || manifest.version !== 2 ||
        !checkDate(manifest.generatedOn) || !Number.isSafeInteger(manifest.caseCount) ||
        manifest.caseCount < 0 || manifest.caseCount > 100000 || !manifest.buckets ||
        typeof manifest.buckets !== 'object' || Array.isArray(manifest.buckets))
      throw Error('Invalid discovery manifest.');
    let count=0;
    for (const [bucket,entry] of Object.entries(manifest.buckets)) {
      if (!bucketPattern.test(bucket) || !keys(entry,['sha256','count','bytes']) ||
          typeof entry.sha256!=='string' || !hashPattern.test(entry.sha256) ||
          !Number.isSafeInteger(entry.count) || entry.count<1 ||
          !Number.isSafeInteger(entry.bytes) || entry.bytes<1 || entry.bytes>payloadLimit)
        throw Error('Invalid discovery bucket descriptor.');
      count+=entry.count;
    }
    if (count!==manifest.caseCount) throw Error('Discovery manifest case count mismatch.');
    return manifest;
  }
  function validateBucket(snapshot,bucket,entry,manifest,canonicalIds) {
    validate(snapshot,canonicalIds);
    if (snapshot.generatedOn!==manifest.generatedOn || Object.keys(snapshot.cases).length!==entry.count ||
        Object.keys(snapshot.cases).some(id=>bucketKey(id)!==bucket))
      throw Error('Discovery bucket identity mismatch.');
    return snapshot;
  }
  const hashText = async text => {
    if (!globalThis.crypto?.subtle) return null;
    const digest=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
    return [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('');
  };
  async function fetchText(fetcher,path,limit) {
    const response=await fetcher(path,{cache:'no-cache',redirect:'error',signal:AbortSignal.timeout(7000)});
    if (!response.ok) throw Error('Search snapshot unavailable.');
    // Bound the streamed response before allocating an unbounded JSON string.
    if (response.body?.getReader) {
      const reader=response.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
      let size=0,raw='';
      try {
        for (;;) {
          const {done,value}=await reader.read();
          if (done) break;
          size+=value.byteLength;
          if(size>limit)throw Error('Search snapshot exceeds its size budget.');
          raw+=decoder.decode(value,{stream:true});
        }
        return {raw:raw+decoder.decode(),size};
      } finally { try{await reader.cancel()}catch{} }
    }
    // Legacy/mock response objects; the real browser uses the bounded stream above.
    const raw=await response.text(),size=new TextEncoder().encode(raw).length;
    if(size>limit)throw Error('Search snapshot exceeds its size budget.');
    return {raw,size};
  }
  let manifestCache,checkedAt=0,manifestPending;
  const bucketCache=new Map(), bucketPending=new Map(), lastCase=new Map();
  function keep(map,key,value,max) {
    map.delete(key);map.set(key,value);
    if(map.size>max) map.delete(map.keys().next().value);
  }
  async function loadManifest(fetcher) {
    if(manifestCache&&Date.now()-checkedAt<30000)return {value:manifestCache,fallback:false};
    manifestPending??=(async()=>{
      try {
        const {raw}=await fetchText(fetcher,manifestPath,payloadLimit);
        const parsed=JSON.parse(raw);
        if(parsed.version===2) {
          if(new TextEncoder().encode(raw).length>manifestLimit)throw Error('Oversize manifest.');
          manifestCache=validateManifest(parsed);
        } else manifestCache=validate(parsed); // previous cached v1 installations
        checkedAt=Date.now();return {value:manifestCache,fallback:false};
      }catch{return {value:manifestCache||null,fallback:Boolean(manifestCache)}}
    })().finally(()=>{manifestPending=null});
    return manifestPending;
  }
  async function load(caseId,fetcher=fetch) {
    const bucket=bucketKey(caseId);
    const manifest=await loadManifest(fetcher);
    const saved=()=>lastCase.has(caseId)?{value:lastCase.get(caseId),fallback:true}:{value:null,fallback:false};
    if(!manifest.value)return saved();
    if(manifest.value.version===1) {
      const row=Object.hasOwn(manifest.value.cases,caseId)?{[caseId]:manifest.value.cases[caseId]}:{};
      const value={version:1,generatedOn:manifest.value.generatedOn,cases:row};
      keep(lastCase,caseId,value,24);return {value,fallback:manifest.fallback};
    }
    const entry=Object.hasOwn(manifest.value.buckets,bucket)?manifest.value.buckets[bucket]:null;
    if(!entry) {
      const value={version:1,generatedOn:manifest.value.generatedOn,cases:{}};
      keep(lastCase,caseId,value,24);return {value,fallback:manifest.fallback};
    }
    const key=bucket+'-'+entry.sha256;
    let data=bucketCache.get(key);
    if(data) keep(bucketCache,key,data,12);
    else {
      if(!bucketPending.has(key)) {
        const p=(async()=>{
          const {raw,size}=await fetchText(fetcher,bucketPrefix+key+'.json',entry.bytes);
          if(size!==entry.bytes)throw Error('Discovery bucket byte mismatch.');
          const hash=await hashText(raw);
          if(hash!==null&&hash!==entry.sha256)throw Error('Discovery bucket checksum mismatch.');
          const parsed=validateBucket(JSON.parse(raw),bucket,entry,manifest.value);
          keep(bucketCache,key,parsed,12);return parsed;
        })().finally(()=>bucketPending.delete(key));
        bucketPending.set(key,p);
      }
      try{data=await bucketPending.get(key)}catch{return saved()}
    }
    const value={version:1,generatedOn:data.generatedOn,cases:Object.hasOwn(data.cases,caseId)?{[caseId]:data.cases[caseId]}:{}};
    keep(lastCase,caseId,value,24);return {value,fallback:manifest.fallback};
  }

  function render(document, host, status, snapshot, canonicalId, editorial, fallback = false) {
    host.replaceChildren();
    const item = snapshot?.cases && Object.hasOwn(snapshot.cases,canonicalId) ? snapshot.cases[canonicalId] : null;
    const editorialDate = editorial?.reviewedOn;
    if (item) {
      status.textContent = (fallback ? 'Saved results · ' : '') + (statuses[item.status] || 'Discovery status unavailable');
      const description = document.createElement('ul');
      const lines = [
        'Last successful search · '+(item.lastSearch || 'None recorded'),
        'Dossier last reviewed · '+(checkDate(editorialDate) && editorialDate || 'No reviewed dossier listed'),
        'Discovery last reviewed · '+(item.lastReview || 'None recorded'),
        'Pending verification · '+item.pending
      ];
      for (const text of lines) {
        const line = document.createElement('li'); line.textContent = text; description.append(line);
      }
      host.append(description);
      const buckets = [
        ['New source leads',item.sources],
        ['Available media',item.connections.filter(row => /^(media|video|audio)$/.test(row.kind))],
        ['Potential connections',item.connections.filter(row => !/^(media|video|audio)$/.test(row.kind))]
      ];
      for (const [title, sources] of buckets) {
        if (!sources.length) continue;
        const heading = document.createElement('h5'); heading.textContent = title; host.append(heading);
        const list = document.createElement('ul');
        for (const source of sources) {
          const url = safeLink(source.url);
          if (!url) continue;
          const line = document.createElement('li');
          const link = document.createElement('a');
          link.href = url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = source.title;
          const metadata = [source.publisher,source.date,source.reason,'found '+source.discovered].filter(Boolean).join(' · ');
          line.append(link,document.createTextNode(' · '+metadata)); list.append(line);
        }
        host.append(list);
      }
      const note = document.createElement('p');
      note.textContent = 'Source leads and connections require interpretation. They do not establish what happened.';
      host.append(note);
      return;
    }
    status.textContent = snapshot ? (fallback ? 'Saved results · ' : '') + 'No discovery search is listed for this case.' : 'Discovery status unavailable.';
    const dossier = document.createElement('p');
    dossier.textContent = checkDate(editorialDate) && editorialDate ? 'Dossier last reviewed · '+editorialDate : 'No reviewed dossier listed.';
    host.append(dossier);
  }

  return {load,render,validate,safeLink,payloadLimit,manifestLimit,bucketKey,validateManifest,validateBucket};
});
