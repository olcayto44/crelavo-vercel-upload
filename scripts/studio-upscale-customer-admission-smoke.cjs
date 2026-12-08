const assert=require("node:assert/strict"),fs=require("node:fs"),{load}=require("./studio-agent-test-loader.cjs");
const {prepareVideoEditRequestIdentity,prepareVideoEditAttempt}=load("src/lib/studio-video-edit-fal-transport.ts");
const raw={reservationId:"11111111-1111-4111-8111-111111111111",owner:"22222222-2222-4222-8222-222222222222",projectId:"33333333-3333-4333-8333-333333333333",sourceSha:"a".repeat(64),quoteHash:"b".repeat(64),target:"1080p",operation:"upscale"};
const origin="https://yahegfagwxvixjnybkaw.supabase.co",id=prepareVideoEditRequestIdentity(raw,origin);
assert.equal(prepareVideoEditAttempt(raw,origin+id.expected+"?token=fixture",origin).requestHash,id.requestHash);assert.throws(()=>prepareVideoEditAttempt(raw,origin+id.expected+"?token=a&token=b",origin));assert.throws(()=>prepareVideoEditRequestIdentity({...raw,operation:"enhance"},origin));
const sql=fs.readFileSync("docs/sql/upscale-customer-enqueue-review.sql","utf8");assert(sql.indexOf("studio_video_edit_live_reserve(p_user")<sql.indexOf("insert into public.studio_video_edit_releases"));assert(sql.includes("from public,anon,authenticated,service_role"));assert(!sql.includes("drop constraint"));assert(sql.includes("upscale_daily_limit"));
const route=fs.readFileSync("src/app/api/studio/upscale-customer/route.ts","utf8");assert(route.indexOf('CRELAVO_UPSCALE_CUSTOMER_ADMISSION_ENABLED')<route.indexOf('rpc("studio_upscale_customer_enqueue"'));assert(route.includes("confirm:z.literal(true)"));assert(route.includes("p.planHash!==q.planHash"));console.log("PASS request identity, gated customer quote and atomic enqueue contract");

const panel=fs.readFileSync("src/components/studio/UpscaleSourcePanel.tsx","utf8");assert(panel.includes('action:"quote",project,asset:selected,target'));assert(panel.includes('action:"reserve"'));assert(panel.includes("window.confirm"));assert(panel.includes("setUncertain(true)"));assert(panel.includes("refreshHistory"));console.log("PASS explicit customer confirmation and history UI wiring");

assert(route.indexOf('const previous=await db.from("studio_video_edit_reservations")')<route.indexOf('CRELAVO_UPSCALE_CUSTOMER_ADMISSION_ENABLED'));assert(route.indexOf('idempotent:true,productionStarted:false')<route.indexOf('if(!q.creditCheck.ok)'));assert(sql.includes("join storage.objects")&&sql.includes("o.metadata->>'size'=a.byte_size::text")&&sql.includes("not b.public"));console.log("PASS read-only replay before wallet/gate and storage-backed source guard");

const download=route.slice(route.indexOf('const downloadId='),route.indexOf('const r=await s.db.from("studio_video_edit_reservations").select("id,target,state,credits,created_at")'));
assert(download.includes('.eq("user_id",s.user.id).eq("project_id",project.data).eq("operation","upscale")'));
assert(download.indexOf('own.data.state!=="settled"')<download.indexOf("createSignedUrl"));
assert(download.includes('c.task_id!==a.task_id')&&download.includes('c.outcome!=="delivered"')&&download.includes('bucket.data?.public!==false'));
assert(download.includes('found[0].metadata?.size')&&download.includes('createSignedUrl(path,60'));
assert(download.includes('u.origin!==dbOrigin')&&download.includes('a.object_path!==path'));
assert(panel.includes('paidRequest(undefined,x.id)')&&panel.includes('MP4 indir'));
console.log("PASS private completed Upscale delivery, exact owner/project/task and receipt guards");
