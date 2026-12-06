'use strict';
// Build-time append-only source overlay, no network, credentials, or database writes.
// The source list is the reconciled public NARA series 597821 catalogue file-unit list.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=function prepare(root){
 const input=path.join(root,'tests/bluebook-release');
 const ids=JSON.parse(fs.readFileSync(path.join(input,'naids.json'),'utf8'));
 const delta=JSON.parse(fs.readFileSync(path.join(input,'missing-naids.json'),'utf8'));
 const set=new Set(ids),missing=new Set(delta),prefix='nara-bluebook-';
 assert.equal(ids.length,10622);assert.equal(set.size,10622);assert.equal(missing.size,394);
 assert(ids.every(n=>Number.isSafeInteger(n)&&n>0));assert(delta.every(n=>set.has(n)));
 assert.equal(ids.reduce((s,n,i)=>(s+((i+1)*n)%1000000007)%1000000007,0),219834663);
 const file=path.join(root,'data/historical-news-archive.json'),rows=JSON.parse(fs.readFileSync(file,'utf8'));
 const by=new Map(rows.map(r=>[r.id,r]));assert.equal(by.size,rows.length);
 const ref=n=>({id:prefix+n,title:'Project Blue Book catalogue reference — NAID '+n,
 source:'US National Archives · Project Blue Book series 597821',url:'https://catalog.archives.gov/id/'+n,year:null,category:'UAP',
 kind:'Official catalogue file unit (metadata pending)',description:'Official catalogue file unit in Project Blue Book series 597821. The identifier and collection membership are verified against the National Archives bulk index. Folder title, date, location and contents have not yet been recovered. This is a source reference, not a verified sighting or a separate incident.',
 dateType:'Folder date not yet recovered',evidenceStatus:'Official catalogue identifier verified; descriptive metadata and original documents awaiting inspection',
 metadataCredit:'US National Archives, official UAP catalogue bulk metadata export',
 metadataSource:'https://catalog.archives.gov/medialz/bulk-downloads/uaps/JSON/catalog-export-597821.json',catalogueMetadataPending:true});
 const present=new Set();
 for(const r of rows){if(!r.id.startsWith(prefix))continue;const n=Number(r.id.slice(prefix.length));
  assert(set.has(n)&&r.url==='https://catalog.archives.gov/id/'+n);present.add(n);
  if(r.catalogueMetadataPending){assert(missing.has(n));assert.deepEqual(r,ref(n))}
  else assert(r.kind==='Individual government case file'&&Number.isInteger(r.year));
 }
 for(const n of ids)if(!missing.has(n))assert(present.has(n),'Previously reviewed source record missing '+n);
 const additions=delta.filter(n=>!present.has(n)).sort((a,b)=>a-b);
 for(const n of additions)rows.push(ref(n));
 assert.equal(rows.filter(r=>r.id.startsWith(prefix)).length,10622);
 if(additions.length){const temp=file+'.archive-candidate-tmp';fs.writeFileSync(temp,JSON.stringify(rows,null,2)+'\n',{flag:'wx'});fs.renameSync(temp,file)}
 console.log('PASS Blue Book catalogue: '+additions.length+' append-only verified ID references; 10,622 represented; 394 metadata pending.');
 return additions.length;
};
if(require.main===module)module.exports(path.resolve(__dirname,'..'));
