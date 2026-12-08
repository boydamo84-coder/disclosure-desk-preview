'use strict';
// Assemble an indexable public News route from the single maintained application template.
const fs=require('node:fs'),path=require('node:path');
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
module.exports=function newsPage(root){
 let html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const seo=JSON.parse(html.match(/<script type="application\/json" id="ddPublicSeo">([^<]+)<\/script>/)[1]);
 // Transform only the scoped head and initial visible sections. Runtime remains shared.
 const replace=(from,to)=>{if(!html.includes(from))throw Error('Missing News page template marker: '+from.slice(0,80));html=html.replace(from,()=>to)};
 replace('<title>'+escape(seo.home.title)+'</title>','<title>'+escape(seo.news.title)+'</title>');
 for(const [attr,name,value] of [['name','description','description'],['property','og:title','title'],['property','og:description','description'],['name','twitter:title','title'],['name','twitter:description','description'],['property','og:url','url']])replace('<meta '+attr+'="'+name+'" content="'+escape(seo.home[value])+'">','<meta '+attr+'="'+name+'" content="'+escape(seo.news[value])+'">');
 replace('<link rel="canonical" href="'+seo.home.url+'">','<link rel="canonical" href="'+seo.news.url+'">');
 const schema=html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/),data=JSON.parse(schema[1]);
 Object.assign(data,{'@type':'CollectionPage',name:seo.news.title,description:seo.news.description,url:seo.news.url});
 replace(schema[0],'<script type="application/ld+json">'+JSON.stringify(data)+'</script>');
 replace('href="#homePage">Skip to content','href="#discover">Skip to content');
 replace('<section id="homePage" tabindex="-1" role="main"','<section id="homePage" class="hidden" tabindex="-1"');
 replace('<section id="discover" class="hidden" tabindex="-1"','<section id="discover" tabindex="-1" role="main"');
 replace('<h1 id="ddHomeHeading">Challenge the claims.<br>Not the people.</h1>','<h2 id="ddHomeHeading">Challenge the claims.<br>Not the people.</h2>');
 replace('<h2 id="ddNewsHeading">Latest UAP &amp; UFO news</h2>','<h1 id="ddNewsHeading">Latest UAP &amp; UFO news</h1>');
 const rows=JSON.parse(fs.readFileSync(path.join(root,'data/news-alerts.json'),'utf8')).filter(r=>r.headline&&!/\|\s*(?:movies?|film|cinema|television|tv reviews?)\s*$|\b(?:movie|film|cinema|tv) review\b/i.test(r.headline)&&(!/\b(?:bigfoot|sasquatch|cryptids?|yeti|loch ness monster|chupacabra|mothman)\b/i.test(r.headline)||/\b(?:uaps?|ufos?|unidentified (?:anomalous|aerial|flying))\b/i.test(r.headline))&&r.source&&r.date&&/^https:\/\//i.test(r.publisherUrl||r.url||'')&&Number.isFinite(Date.parse(r.date))).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,6);
 const links=rows.map(r=>'<li><a href="'+escape(r.publisherUrl||r.url)+'">'+escape(r.headline)+'</a> — '+escape(r.source)+' · <time datetime="'+escape(new Date(r.date).toISOString())+'">'+escape(new Date(r.date).toISOString().slice(0,10))+'</time></li>').join('');
 replace('<!-- dd-news-snapshot -->','<noscript><section aria-label="News snapshot"><h2>Source-linked headlines from the release snapshot</h2><p>The interactive feed needs JavaScript. These dated reports are from the published snapshot, not a live list.</p><ul>'+links+'</ul><p><a href="/">Return to UAPDisclosureDesk Home</a></p></section></noscript>');
 return html;
};
