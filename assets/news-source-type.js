/* Source-type labels describe provenance, never credibility or claim truth. */
(()=>{
'use strict';
const newsPublishers=new Set(['ap news','associated press','al jazeera','bbc','bbc news','cbc','cbs news','cnn','nbc news','reuters','sky news','the guardian','the independent','the new york times','the washington post']);
const type=row=>{
 const declared=String(row?.sourceType||'').toLowerCase().trim();
 let host='';try{host=new URL(row?.publisherUrl||row?.url).hostname.toLowerCase()}catch{}
 if(/\.(?:gov|mil)(?:\.[a-z]{2})?$/.test(host)||/^(?:official|government|agency)(?:[ _-].*)?$/.test(declared))return 'official';
 if(/^(?:science|academic|peer[ _-]reviewed|scientific)(?:[ _-].*)?$/.test(declared))return 'science';
 if(/^(?:news|press|journalism|media|publisher)(?:[ _-].*)?$/.test(declared)||newsPublishers.has(String(row?.source||'').toLowerCase().trim()))return 'media';
 return 'other';
};
window.DDNewsSourceType=Object.freeze({type});
})();
