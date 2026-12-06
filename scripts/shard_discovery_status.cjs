'use strict';
// Read-only publisher transform; input must be an explicitly reviewed v1 export.
const {createHash}=require('node:crypto'),fs=require('node:fs');
const updates=require('../assets/case-discovery-updates.js');
const totalLimit=128_000_000;
function build(snapshot,canonicalIds){
  updates.validate(snapshot,canonicalIds);
  const groups=new Map();
  for(const id of Object.keys(snapshot.cases).sort()){
    const bucket=updates.bucketKey(id);
    if(!groups.has(bucket))groups.set(bucket,{});
    groups.get(bucket)[id]=snapshot.cases[id];
  }
  const manifest={version:2,generatedOn:snapshot.generatedOn,caseCount:Object.keys(snapshot.cases).length,buckets:{}};
  const files=new Map();
  for(const [bucket,cases] of [...groups].sort(([a],[b])=>a.localeCompare(b))){
    const raw=JSON.stringify({version:1,generatedOn:snapshot.generatedOn,cases})+'\n';
    const bytes=Buffer.byteLength(raw),sha256=createHash('sha256').update(raw).digest('hex');
    if(bytes>updates.payloadLimit)throw Error('Discovery bucket exceeds size budget: '+bucket);
    manifest.buckets[bucket]={sha256,count:Object.keys(cases).length,bytes};
    files.set('data/archive-research/discovery-status-'+bucket+'-'+sha256+'.json',raw);
  }
  updates.validateManifest(manifest);
  const raw=JSON.stringify(manifest)+'\n';
  if(Buffer.byteLength(raw)>updates.manifestLimit)throw Error('Discovery manifest exceeds size budget.');
  files.set('data/archive-research/discovery-status.json',raw);
  return {manifest,files};
}
function fromFile(file,canonicalIds){
  if(!file)return build({version:1,generatedOn:null,cases:{}},canonicalIds);
  const stat=fs.statSync(file);
  if(!stat.isFile()||stat.size>totalLimit)throw Error('Reviewed discovery snapshot exceeds aggregate budget.');
  return build(JSON.parse(fs.readFileSync(file,'utf8')),canonicalIds);
}
module.exports={build,fromFile,totalLimit};
