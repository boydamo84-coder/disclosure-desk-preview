const allowed = new Set(["https://uapdisclosuredesk.com","https://www.uapdisclosuredesk.com"]);
Deno.serve(async (req) => {
 const origin=req.headers.get("origin")||"";
 const headers={"content-type":"application/json; charset=utf-8","cache-control":"no-store","vary":"Origin","access-control-allow-origin":allowed.has(origin)?origin:"https://uapdisclosuredesk.com","access-control-allow-methods":"POST, OPTIONS","access-control-allow-headers":"authorization, apikey, content-type"};
 const reply=(status,ok)=>new Response(JSON.stringify({ok}),{status,headers});
 if(!allowed.has(origin))return reply(403,false);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST"||!req.headers.get("content-type")?.startsWith("application/json"))return reply(405,false);
 if(Number(req.headers.get("content-length")||0)>4096)return reply(413,false);
 let body;
 try{const buffer=await req.text();if(buffer.length>4096)return reply(413,false);body=JSON.parse(buffer);}catch{return reply(400,false);}
 if(!body||typeof body!=="object"||Array.isArray(body))return reply(400,false);
 if(body.website)return reply(200,true);
 const email=typeof body.email==="string"?body.email.trim().toLowerCase():"";
 const device=typeof body.device==="string"?body.device.trim():"";
 const android=typeof body.android==="string"?body.android.trim():"";
 if(email.length<6||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||device.length>80||android.length>40||body.commitment!==true||body.consent!==true)return reply(400,false);
 try{
  const url=Deno.env.get("SUPABASE_URL"), key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!key)return reply(503,false);
  const r=await fetch(url+"/rest/v1/rpc/dd_android_tester_apply",{method:"POST",headers:{apikey:key,authorization:"Bearer "+key,"content-type":"application/json"},body:JSON.stringify({p_email:email,p_device:device,p_android:android,p_commitment:true,p_consent:true})});
  if(!r.ok)return reply(503,false);
  if(await r.json()!==true)return reply(429,false);
  return reply(200,true);
 }catch{return reply(503,false)}
});
