// Public, private-record beta intake. Turnstile is enabled only when both environment
// values are provisioned; a partially configured challenge fails closed.
const allowed = new Set(["https://uapdisclosuredesk.com","https://www.uapdisclosuredesk.com"]);
const hosts = new Set(["uapdisclosuredesk.com","www.uapdisclosuredesk.com"]);
const action="android_beta", maxBytes=4096;
async function boundedJson(req){
 const len=req.headers.get("content-length");
 if(len!==null&&(!/^\d+$/.test(len)||Number(len)>maxBytes))throw new RangeError("Size");
 if(!req.body)throw new Error("Body missing");
 const reader=req.body.getReader(), chunks=[];let size=0;
 try{
  for(;;){const {value,done}=await reader.read();if(done)break;
   size+=value.byteLength;if(size>maxBytes){await reader.cancel();throw new RangeError("Size");}
   chunks.push(value);
  }
 }finally{reader.releaseLock();}
 const data=new Uint8Array(size);let offset=0;
 for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.byteLength;}
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(data));
}
Deno.serve(async (req) => {
 const origin=req.headers.get("origin")||"";
 const headers={"content-type":"application/json; charset=utf-8","cache-control":"no-store","vary":"Origin","access-control-allow-origin":allowed.has(origin)?origin:"https://uapdisclosuredesk.com","access-control-allow-methods":"GET, POST, OPTIONS","access-control-allow-headers":"authorization, apikey, content-type"};
 const reply=(status,payload)=>new Response(JSON.stringify(payload),{status,headers});
 if(!allowed.has(origin))return reply(403,{ok:false});
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 const siteKey=Deno.env.get("DD_BETA_TURNSTILE_SITE_KEY")||"";
 const secret=Deno.env.get("DD_BETA_TURNSTILE_SECRET")||"";
 if(Boolean(siteKey)!==Boolean(secret))return reply(503,{ok:false});
 if(req.method==="GET")return reply(200,{ok:true,challenge:siteKey?{siteKey,action}:null});
 if(req.method!=="POST"||req.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")return reply(405,{ok:false});
 let body;
 try{body=await boundedJson(req);}catch(error){return reply(error instanceof RangeError?413:400,{ok:false});}
 if(!body||typeof body!=="object"||Array.isArray(body))return reply(400,{ok:false});
 if(body.website)return reply(200,{ok:true});
 const email=typeof body.email==="string"?body.email.trim().toLowerCase():"";
 const device=typeof body.device==="string"?body.device.trim():"";
 const android=typeof body.android==="string"?body.android.trim():"";
 if(email.length<6||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||device.length>80||android.length>40||body.commitment!==true||body.consent!==true)return reply(400,{ok:false});
 try{
  if(secret){
   const token=typeof body.challengeToken==="string"?body.challengeToken:"";
   if(!token||token.length>2048)return reply(403,{ok:false,challengeRequired:true});
   const verification=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({secret,response:token}),signal:AbortSignal.timeout(7000)});
   if(!verification.ok)return reply(503,{ok:false});
   const result=await verification.json();
   if(result.success!==true||!hosts.has(result.hostname)||result.hostname!==new URL(origin).hostname||result.action!==action)return reply(403,{ok:false,challengeRequired:true});
  }
  const url=Deno.env.get("SUPABASE_URL"), key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!key)return reply(503,{ok:false});
  const r=await fetch(url+"/rest/v1/rpc/dd_android_tester_apply",{method:"POST",headers:{apikey:key,authorization:"Bearer "+key,"content-type":"application/json"},body:JSON.stringify({p_email:email,p_device:device,p_android:android,p_commitment:true,p_consent:true}),signal:AbortSignal.timeout(7000)});
  if(!r.ok)return reply(503,{ok:false});
  if(await r.json()!==true)return reply(429,{ok:false});
  return reply(200,{ok:true});
 }catch{return reply(503,{ok:false});}
});
