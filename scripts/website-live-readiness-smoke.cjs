const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {standaloneWebsiteLiveReadiness}=load("src/lib/website-selfhost-live-readiness.ts");
const mod={exports:{}};new Function("module","require",standaloneWebsiteLiveReadiness)(mod,require);
const env={SITE_LIVE_READINESS:"1",SITE_STRIPE_LIVE_READ_KEY:"rk_live_fixture_123456789",SITE_STRIPE_LIVE_ACCOUNT:"acct_fixture123",SITE_STRIPE_LIVE_MONTHLY_PRICE:"price_monthfixture123",SITE_STRIPE_LIVE_YEARLY_PRICE:"price_yearfixture123",SITE_STRIPE_LIVE_WEBHOOK_SECRET:"whsec_fixture123456789"};
let calls=[],wrongAccount=false,testMode=false,badYear=false,status=0,html="";
const transport=async(url,opts)=>{
 assert.equal(opts.method,"GET");assert.equal(opts.redirect,"error");assert.equal(opts.headers.Authorization,"Bearer "+env.SITE_STRIPE_LIVE_READ_KEY);
 calls.push(url);const p=url.split("/v1/")[1];
 if(p==="account")return Response.json({object:"account",id:wrongAccount?"acct_other123":env.SITE_STRIPE_LIVE_ACCOUNT,charges_enabled:true,payouts_enabled:true,details_submitted:true,capabilities:{card_payments:"active"},country:"US"});
 if(p==="balance")return Response.json({object:"balance",livemode:!testMode,available:[],pending:[]});
 const interval=p.endsWith(env.SITE_STRIPE_LIVE_MONTHLY_PRICE)?"month":"year";
 return Response.json({object:"price",id:p.split("/")[1],livemode:true,active:true,type:"recurring",billing_scheme:"per_unit",recurring:{interval:badYear&&interval==="year"?"month":interval,interval_count:1,usage_type:"licensed"},unit_amount:interval==="year"?12000:1000,currency:"usd"});
};
const deps={config:{modules:["accounts","catalog","orders"],language:"en"},origin:new URL("https://fixture.example"),local:false,esc:String,hidden:()=>"",page:(_t,b)=>b,send:(_r,s,b)=>{status=s;html=b},rate:()=>true,transport,env};
(async()=>{
 const off=mod.exports({...deps,env:{...env,SITE_STRIPE_LIVE_READ_KEY:"sk_live_fixture123456789"}});assert.equal((await off.check()).ok,false);assert.equal(calls.length,0);
 const local=mod.exports({...deps,local:true});assert.equal((await local.check()).ok,false);assert.equal(calls.length,0);
 const m=mod.exports(deps);assert.equal((await m.check()).checkoutEnabled,false);assert.equal(calls.length,4);
 wrongAccount=true;calls=[];assert.equal((await m.check()).ok,false);assert.equal(calls.length,1);wrongAccount=false;
 testMode=true;calls=[];assert.equal((await m.check()).ok,false);assert.equal(calls.length,2);testMode=false;
 badYear=true;assert.equal((await m.check()).ok,false);badYear=false;
 const result=await m.check();assert.equal(result.ok,true);assert.equal(result.checkoutEnabled,false);
 await m.adminPost("/admin/live-merchant-check",new URLSearchParams(),{});assert.equal(status,403);
 await m.adminPost("/admin/live-merchant-check",new URLSearchParams({confirm:"read"}),{});assert.equal(status,200);assert(html.includes("Live checkout is disabled"));assert(!html.includes(env.SITE_STRIPE_LIVE_READ_KEY));assert(!html.includes(env.SITE_STRIPE_LIVE_ACCOUNT));
 console.log("PASS Website live merchant readiness: read-only transport, correct account, live mode, monthly/yearly prices, no key disclosure or checkout activation (synthetic)");
})().catch(e=>{console.error(e);process.exitCode=1});
