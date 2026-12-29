const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const lib=load("src/lib/b2b-space-dispatch.ts",{});
const token="12345678-1234-1234-1234-123456789012",job="12345678-1234-1234-1234-123456789013",email="a@example.test";
const list=(data,has_more=false)=>Response.json({object:"list",data,has_more});
const mail={recipient:email,mail_subject:"Fixture",mail_body:"Fixture",token};
async function main(){
 await assert.rejects(lib.readSpaceSuppressions("fixture",async()=>list([],true)));
 await assert.rejects(lib.readSpaceSuppressions("fixture",async()=>new Response(null,{status:401})));
 assert((await lib.readSpaceSuppressions("fixture",async()=>list([{email}]))).has(email));
 const consent=(subscription,unsubscribed=false)=>lib.spaceProviderConsent(email,token,"fixture",async u=>u.endsWith("/topics")?list([{id:token,subscription}]):Response.json({object:"contact",email,unsubscribed}));
 assert.equal(await consent("opt_in"),true);assert.equal(await consent("opt_out"),false);assert.equal(await consent("opt_in",true),false);
 assert.equal(await lib.sendSpaceMail(job,mail,"space@crelavo.com","fixture",async(u,opts)=>{
 assert.equal(u,"https://api.resend.com/emails");assert.equal(opts.headers["Idempotency-Key"],"space-"+job);
 const b=JSON.parse(opts.body);assert.deepEqual(b.to,[email]);assert.equal(b.headers["List-Unsubscribe-Post"],"List-Unsubscribe=One-Click");assert(b.text.includes("/api/b2b/space-unsubscribe?token="+token));
 return Response.json({id:token});}),token);
 assert.equal(await lib.sendSpaceMail(job,mail,"space@crelavo.com","fixture",async()=>Response.json({id:"invalid"})),null);
 let revokes=0;
 const unsub=load("src/app/api/b2b/space-unsubscribe/route.ts",{"@/lib/supabase":{supabaseAdmin:()=>({rpc:async(n,a)=>{assert.equal(n,"unsubscribe_b2b_space");assert.equal(a.p_token,token);revokes++;return {error:null}}})}});
 const url="https://www.crelavo.com/api/b2b/space-unsubscribe?token="+token;
 assert.equal(unsub.GET(new Request(url)).status,200);assert.equal(revokes,0);
 assert.equal((await unsub.POST(new Request(url,{method:"POST"}))).status,200);assert.equal(revokes,1);
 assert.equal((await unsub.POST(new Request("https://www.crelavo.com/api/b2b/space-unsubscribe",{method:"POST"}))).status,400);
 const worker=load("src/app/api/internal/b2b-space-email/route.ts",{"@/lib/supabase":{supabaseAdmin:()=>{throw Error("Must not reach database")}},"@/lib/b2b-space-dispatch":lib});
 const env={...process.env};try{
 process.env.CRON_SECRET="fixture-secret-not-a-real-secret";process.env.VERCEL_ENV="production";delete process.env.B2B_SPACE_EMAIL_ENABLED;
 const url="https://www.crelavo.com/api/internal/b2b-space-email";
 assert.equal((await worker.GET(new Request(url))).status,401);
 const req=new Request(url,{headers:{authorization:"Bearer "+process.env.CRON_SECRET}});
 assert.equal((await (await worker.GET(req)).json()).skipped,"disabled");
 }finally{for(const k of ["CRON_SECRET","VERCEL_ENV","B2B_SPACE_EMAIL_ENABLED"]){if(env[k]===undefined)delete process.env[k];else process.env[k]=env[k]}}
 console.log("PASS Space provider consent, suppression fail-closed, one-click unsubscribe, idempotency and disabled route");
}
main().catch(e=>{console.error(e);process.exitCode=1});
