'use strict';
const assert=require('node:assert/strict');
const {build,assetKey}=require('../assets/case-connections.js');
const generator=require('./build_case_connection_evidence.cjs');
const rows=[
 {id:'alpha',title:'Alpha report',year:2020,url:'https://www.dvidshub.net/video/123456/alpha'},
 {id:'beta',title:'Beta account',year:1990,url:'https://dvidshub.net/video/123456'},
 {id:'gamma',title:'Gamma document',year:2002,url:'https://example.org/collection'},
 {id:'delta',title:'Delta research',year:1999,url:'https://example.org/collection'},
 {id:'alias',title:'Divergent alias',year:2000,url:'https://example.org/alias'}
];
const evidence=generator({cases:[{id:'gamma',sources:[{url:rows[0].url,locator:'Specific reference'}]}],index:{caseIds:{alias:'alpha',alpha:'alpha'}}});
const people={valid:true,links:[{caseId:'gamma',personId:'public-person',personName:'Public Person',reviewStatus:'editorial-draft',eventVerified:false,source:{url:'https://example.org/person-a'}},{caseId:'delta',personId:'public-person',personName:'Public Person',reviewStatus:'editorial-draft',eventVerified:false,source:{url:'https://example.org/person-b'}}]};
const engine=build(rows,{evidence,people});
const alpha=engine.search(rows[0]);
assert.equal(alpha.find(r=>r.id==='beta').relationship,'same-original-asset');
assert.equal(alpha.find(r=>r.id==='gamma').relationship,'same-original-asset');
assert.equal(alpha.find(r=>r.id==='alias').relationship,'catalogue-alias');
const rel=engine.search(rows[2]).find(r=>r.id==='delta');
assert.equal(rel.relationship,'potential-connection');assert.equal(rel.personMatches.length,1);
assert.equal(build(rows).search(rows[2]).find(r=>r.id==='delta'),undefined);
assert.equal(assetKey('https://www.dvidshub.net.evil.org/video/123456'),'');
assert.equal(assetKey('https://www.dvidshub.net/video/123456/alpha'),'dvids-video:123456');
assert.equal(assetKey('https://www.war.gov/medialink/ufo/docs-112026-release-08/file.pdf'),'official-pdf:war.gov/medialink/ufo/docs-112026-release-08/file.pdf');
assert.equal(assetKey('https://www.war.gov/medialink/ufo/'),'');
console.log('PASS exact asset identity, dossier-linked originals, catalogue aliases, cited person links, shared collection rejection and spoofed hostname rejection');
