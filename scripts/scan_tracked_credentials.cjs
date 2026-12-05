'use strict';
// Narrow, deterministic CI credential check. Never prints matched values.
// Public Supabase anon/publishable keys are expected; privileged JWTs are not.
const fs=require('node:fs'),cp=require('node:child_process');
const rules={
 supabaseSecret:/\bsb_secret_[A-Za-z0-9_-]{20,}/g,
 privateKey:/-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----/g,
 github:/\b(?:gh[pousr]_[A-Za-z0-9]{25,}|github_pat_[A-Za-z0-9_]{30,})/g,
 stripe:/\b(?:sk|rk)_live_[A-Za-z0-9]{16,}/g,
 aws:/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g,
 openai:/\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{25,}/g,
 resend:/\bre_[A-Za-z0-9_]{24,}/g,
 googleApi:/\bAIza[0-9A-Za-z_-]{35}/g,
 slack:/\bxox[baprs]-[A-Za-z0-9-]{20,}/g
};
let scanned=0,findings=0;
function scan(file,bytes){
 if(bytes.subarray(0,8192).includes(0)||bytes.length>25_000_000)return;
 const s=bytes.toString('utf8');if(s.includes('\uFFFD'))return;
 scanned++;
 for(const [name,rx] of Object.entries(rules)){
  const matches=[...s.matchAll(rx)];if(matches.length){findings++;console.error('REVIEW '+name+' in '+file+' ('+matches.length+' matches; values redacted)');}
 }
 for(const m of s.matchAll(/eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{12,}/g)){
  try{
   const payload=JSON.parse(Buffer.from(m[0].split('.')[1],'base64url').toString());
   if(payload.role&&payload.role!=='anon'){findings++;console.error('REVIEW non-anonymous JWT in '+file+' (value redacted)');}
  }catch{}
 }
}
for(const f of cp.execFileSync('git',['ls-files','-z']).toString().split('\0').filter(Boolean)){
 if(fs.existsSync(f)&&fs.statSync(f).isFile())scan(f,fs.readFileSync(f));
}
if(findings){console.error('Credential-pattern scan requires review: '+findings+' findings.');process.exitCode=1;}
else console.log('PASS credential-pattern scan: '+scanned+' tracked text files; no recognized privileged credential patterns.');
