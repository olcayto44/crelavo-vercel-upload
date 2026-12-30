const assert=require("node:assert/strict"),fs=require("node:fs"),{load}=require("./studio-agent-test-loader.cjs");
let auth=false,source="env-session",reads=[],spaceMissing=true,deliveryMissing=false,businessMissing=true;
const db={from(table){const r={table,filters:{},select(cols,options){assert.equal(cols,"id");assert.deepEqual(options,{count:"exact",head:true});return r},gte(k,v){r.filters.gte=[k,v];return r},lte(k,v){r.filters.lte=[k,v];return r},eq(k,v){r.filters[k]=v;return r},not(k,op,v){assert.equal(op,"is");assert.equal(v,null);r.filters[k]="tracked";return r},abortSignal(signal){assert(signal instanceof AbortSignal);reads.push(r);let n=table==="b2b_email_queue"?({accepted:4,reserved:2,failed:1,blocked:0}[r.filters.state]??7):({accepted:3,reserved:0,failed:0,blocked:1}[r.filters.state]??4);if(r.filters.delivery_status)n=r.filters.delivery_status==="tracked"?2:r.filters.delivery_status==="delivered"?1:0;return Promise.resolve((table==="b2b_space_campaign_queue"&&spaceMissing)||((deliveryMissing||(table==="b2b_email_queue"&&businessMissing))&&r.filters.delivery_status)?{error:{code:"42P01"},count:null}:{error:null,count:n})}};return r}};
const route=load("src/app/api/admin/b2b-mail-performance/route.ts",{"@/lib/admin-guard":{requireAdminPermission:async()=>auth?{ok:true,context:{source}}:{ok:false}},"@/lib/supabase":{supabaseAdmin:()=>db},"@/lib/b2b-calendar":{researchDay:()=> "2026-01-02"}});
const {mailPeriodBounds,sumCounts}=load("src/lib/b2b-mail-performance.ts");
const req=p=>new Request("https://www.crelavo.com/api/admin/b2b-mail-performance"+p);
async function main(){
 assert.equal((await route.GET(req(""))).status,403);assert.equal(reads.length,0);
 auth=true;source="other";assert.equal((await route.GET(req(""))).status,403);assert.equal(reads.length,0);source="env-session";
 assert.equal((await route.GET(req("?period=100"))).status,400);assert.equal(reads.length,0);
 let response=await route.GET(req("?period=7d")),r=await response.json();
 assert.equal(response.headers.get("cache-control"),"private, no-store");assert.equal(r.start,"2025-12-27");assert.equal(r.end,"2026-01-02");assert.equal(r.business.accepted,4);assert.equal(r.business.delivered,null);assert.equal(r.space.reservedTotal,null);
 for(const q of reads){assert.deepEqual(q.filters.gte,["send_day","2025-12-27"]);assert.deepEqual(q.filters.lte,["send_day","2026-01-02"])}
 spaceMissing=false;businessMissing=false;reads=[];r=await (await route.GET(req("?period=30d"))).json();assert.equal(r.start,"2025-12-04");assert.equal(r.space.delivered,1);assert.equal(r.business.delivered,1);assert.equal(r.business.deliveryTracked,2);assert.equal(r.business.deliveryUntracked,2);assert.equal(r.space.complained,0);assert.equal(r.business.blocked,0);assert.equal(reads.length,24);
 deliveryMissing=true;r=await (await route.GET(req(""))).json();assert.equal(r.start,r.end);assert.equal(r.space.accepted,3);assert.equal(r.space.delivered,null);
 assert.equal(sumCounts(4,null),null);assert.equal(sumCounts(4,0),4);assert.equal(mailPeriodBounds("7d","2024-03-01").start,"2024-02-24");
 const src=fs.readFileSync("src/app/api/admin/b2b-mail-performance/route.ts","utf8");assert(!/export async function POST|\.insert\(|\.update\(|\.rpc\(|fetch\(/.test(src));
 assert(fs.readFileSync("src/components/B2bWorkspace.tsx","utf8").includes("<B2bMailPerformancePanel/>"));
 console.log("PASS owner-only mail performance, 1/7/30 Istanbul date windows, independent exact counts, missing delivery data, no provider or writes");
}
main().catch(e=>{console.error(e);process.exitCode=1});
