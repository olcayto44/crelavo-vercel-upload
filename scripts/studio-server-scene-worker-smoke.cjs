const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const user="11111111-1111-4111-8111-111111111111",id="22222222-2222-4222-8222-222222222222",first="33333333-3333-4333-8333-333333333333",second="44444444-4444-4444-8444-444444444444";
let calls=0,unknown=false,rows=[],jobs=[];
const table="studio_server_scene_batches";
const mk=(state="queued")=>({id,user_id:user,scenes:[{index:1,model:"wan",prompt:"First scene",aspect:"16:9",jobId:first},{index:2,model:"wan",prompt:"Second scene",aspect:"16:9",jobId:second}],cap_credits:400,next_index:0,state,updated_at:new Date(Date.now()-240000).toISOString()});
const db={auth:{admin:{getUserById:async()=>({data:{user:{email_confirmed_at:"2026-12-01"}},error:null})}},from(name){
 let filters=[],changes=null,limit=Infinity,single=false;
 const query={select(){return query},eq(k,v){filters.push(x=>x[k]===v);return query},in(k,v){filters.push(x=>v.includes(x[k]));return query},order(){return query},limit(n){limit=n;return query},update(v){changes=v;return query},maybeSingle(){single=true;return query},then(resolve,reject){try{
 const data=name===table?rows:name==="studio_wan_customer_jobs"?jobs:name==="credit_balances"?[{user_id:user,balance:5000,reserved:0}]:[];
 const matching=data.filter(x=>filters.every(f=>f(x))).slice(0,limit);
 if(changes)matching.forEach(x=>Object.assign(x,changes));
 const copy=JSON.parse(JSON.stringify(matching));return Promise.resolve({data:single?copy[0]??null:copy,error:null}).then(resolve,reject);
 }catch(e){return Promise.reject(e).then(resolve,reject)}}};return query;
}};
const unavailable=()=>{throw Error("unexpected provider path")};
const {serverSceneTick}=load("src/lib/studio-agent/server-scene-worker.ts",{"server-only":{},"@/lib/supabase":{supabaseAdmin:unavailable},"./wan-customer":{wanAdmission:()=>true,wanPolicy:async()=>true,wanHash:()=>"mock",wanTransition:async(_db,owner,job)=>{calls++;if(unknown)throw Error("unconfirmed");jobs.push({id:job,user_id:owner,state:"reserved",credits:200});return {state:"reserved"}}},"./runway-customer":{},"./customer-video-config":{},"./magi2-runtime-readiness":{},"./central-video-policy":{},"./studio-video-attempt":{}});
(async()=>{
 Object.assign(process.env,{VERCEL_ENV:"production",NEXT_PUBLIC_SUPABASE_URL:"https://yahegfagwxvixjnybkaw.supabase.co",CRELAVO_VIDEO_CUSTOMER_WORKER_ENABLED:"1",CRELAVO_SERVER_SCENE_BATCH_ENABLED:"0",CRON_SECRET:"a".repeat(32)});
 delete process.env.STUDIO_AGENT_ISOLATED_PREVIEW;
 assert.equal(await serverSceneTick(),"disabled");
 process.env.CRELAVO_SERVER_SCENE_BATCH_ENABLED="1";rows=[mk()];
 await Promise.all([serverSceneTick(db),serverSceneTick(db)]);assert.equal(calls,1);assert.equal(rows[0].state,"waiting");
 await serverSceneTick(db);assert.equal(calls,1);jobs[0].state="settled";await serverSceneTick(db);assert.equal(rows[0].next_index,1);
 await serverSceneTick(db);assert.equal(calls,2);jobs[1].state="settled";await serverSceneTick(db);assert.equal(rows[0].state,"completed");assert.equal(rows[0].next_index,2);
 rows=[mk("dispatching")];jobs=[];await serverSceneTick(db);assert.equal(calls,2);assert.equal(rows[0].state,"review");
 rows=[mk("dispatching")];jobs=[{id:first,user_id:user,state:"reserved",credits:200}];await serverSceneTick(db);assert.equal(calls,2);assert.equal(rows[0].state,"waiting");
 rows=[mk()];jobs=[];unknown=true;await serverSceneTick(db);assert.equal(rows[0].state,"review");await serverSceneTick(db);assert.equal(calls,3);
 rows=[mk("stopped")];await serverSceneTick(db);assert.equal(calls,3);
 console.log("PASS background queue: double claim, per-scene settlement, restart observation, ambiguous reserve and stop (mock only)");
})().catch(e=>{console.error(e);process.exitCode=1});
