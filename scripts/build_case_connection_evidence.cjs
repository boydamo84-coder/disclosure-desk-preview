'use strict';
// Build only from already-validated public archive research. Do not fetch network or user data.
const coverage={
 'featured-rendlesham-1980':{'itv-anglia-2013':'regional'},
 'featured-nimitz-2004':{'dietrich-fravor-cbs':'national','abc10-san-diego':'regional'},
 'featured-roswell-1947':{'rd-record-july-9':'local','rd-record-july-8':'local','ny-times-july-9':'national'},
 'featured-jal-1628':{'adn-rich-interview':'regional','washington-post-early-wire':'national'}
};
module.exports = function build(archiveResearch) {
 const sources=[],press={};
 for (const dossier of archiveResearch.cases) {
  const items=[];
  for (const source of dossier.sources) {
   sources.push({caseId:dossier.id,url:source.url,locator:source.locator});
   const scope=coverage[dossier.id]?.[source.id];
   if(source.section!=='press'&&!scope)continue;
   // These are existing editorial sources, not automatic external search results.
   items.push({id:source.id,title:source.title,publisher:source.publisher,date:source.date??null,
    scope:scope||'not-classified',basis:source.basis||'not-classified',url:source.url,
    locator:source.locator,host:source.host||null,access:source.access||'source-link'});
  }
  if(items.length)press[dossier.id]=items;
 }
 return {version:1,aliases:archiveResearch.index.caseIds,sources,press};
};
