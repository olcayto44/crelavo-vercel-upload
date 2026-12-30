const assert=require("node:assert/strict"),{createHmac}=require("node:crypto"),{load}=require("./studio-agent-test-loader.cjs");
const lib=load("src/lib/b2b-business-delivery.ts");
const id="msg_fixture",token="12345678-1234-1234-1234-123456789012",secret="whsec_"+Buffer.alloc(32,42).toString("base64");
const raw=JSON.stringify({type:"email.delivered",created_at:new Date().toISOString(),data:{from:"Crelavo <business@crelavo.com>",to:["a@example.test"],email_id:token}});
const header=(body,timestamp=String(Math.floor(Date.now()/1000)))=>new Headers({"svix-id":id,"svix-timestamp":timestamp,"svix-signature":"v1,"+createHmac("sha256",Buffer.alloc(32,42)).update(id+"."+timestamp+"."+body).digest("base64")});
async function main(){
 assert.equal(lib.verifyBusinessEvent(raw,header(raw),secret),id);
 assert.equal(lib.verifyBusinessEvent(raw+" ",header(raw),secret),null);
 assert.equal(lib.verifyBusinessEvent(raw,header(raw,"1700000000"),secret),null);
 assert.equal(lib.parseBusinessEvent(raw,id).p_status,"delivered");
 assert.equal(lib.parseBusinessEvent(raw.replace("business@","space@"),id),null);
 assert.throws(()=>lib.parseBusinessEvent(raw.replace("a@example.test","invalid"),id));
 let calls=0,ready=false;
 const route=load("src/app/api/webhooks/b2b-business-delivery/route.ts",{"@/lib/b2b-business-delivery":lib,"@/lib/supabase":{supabaseAdmin:()=>({rpc:async(n,a)=>{calls++;assert.equal(n,"record_b2b_business_delivery");assert.equal(a.p_provider,token);return {data:ready,error:null}}})}});
 const env={...process.env};try{
 process.env.VERCEL_ENV="production";process.env.RESEND_BUSINESS_WEBHOOK_SECRET=secret;delete process.env.B2B_BUSINESS_WEBHOOK_ENABLED;
 const post=(h=header(raw),body=raw)=>route.POST(new Request("https://www.crelavo.com/api/webhooks/b2b-business-delivery",{method:"POST",headers:h,body}));
 assert.equal((await post()).status,503);assert.equal(calls,0);
 process.env.B2B_BUSINESS_WEBHOOK_ENABLED="true";assert.equal((await post(new Headers())).status,401);assert.equal(calls,0);
 assert.equal((await post(header(raw.replace("business@","space@")),raw.replace("business@","space@"))).status,204);assert.equal(calls,0);
 assert.equal((await post()).status,503);ready=true;assert.equal((await post()).status,204);assert.equal(calls,2);
 }finally{for(const k of ["VERCEL_ENV","RESEND_BUSINESS_WEBHOOK_SECRET","B2B_BUSINESS_WEBHOOK_ENABLED"]){if(env[k]===undefined)delete process.env[k];else process.env[k]=env[k]}}
 console.log("PASS signed webhook, raw body tamper and replay rejection, sender validation, disabled and retry gates");
}
main().catch(e=>{console.error(e);process.exitCode=1});
