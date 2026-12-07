const {createClient}=require("@supabase/supabase-js"),{createHash}=require("node:crypto");
const e=process.env,origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",endpoint="fal-ai/wan/v2.2-a14b/text-to-video/turbo",model="wan22-turbo",task="01a25261-99af-71d1-80f0-c6e7ca4e2915";
if(e.MODEL_MEDIA_TEST_DATABASE_URL!==origin||e.MODEL_MEDIA_TEST_DATABASE_ORIGIN!==origin||e.VERCEL_ENV==="production"||e.RAILWAY_SERVICE_ID!=="01c00ca3-2ca5-4103-ab6a-5c19b1312759"||!e.FAL_BILLING_KEY||!e.MODEL_MEDIA_TEST_SERVICE_KEY)throw Error("ISOLATED_BILLING_SCOPE");
(async()=>{const db=createClient(origin,e.MODEL_MEDIA_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const row=await db.from("studio_video_model_acceptance").select("state,request_id,claimed_at,evidence").eq("model",model).maybeSingle();
 if(row.error||row.data?.state!=="artifact_validated"||row.data.request_id!==task||row.data.evidence?.signed_delivery!==true)throw Error("EXACT_TASK_REQUIRED");
 if(row.data.evidence.billing_state==="verified"){console.log("WAN_RECEIPT_ALREADY_VERIFIED");return;}
 const start=Date.parse(row.data.claimed_at);if(!Number.isFinite(start)||start>Date.now()||Date.now()-start>604800000)throw Error("BILLING_WINDOW");
 const u=new URL("https://api.fal.ai/v1/models/billing-events");u.searchParams.set("request_id",task);u.searchParams.set("endpoint_id",endpoint);u.searchParams.set("start",new Date(start-300000).toISOString());u.searchParams.set("end",new Date().toISOString());u.searchParams.set("limit","100");
 const response=await fetch(u,{method:"GET",redirect:"error",signal:AbortSignal.timeout(20000),headers:{Authorization:"Key "+e.FAL_BILLING_KEY}});if(!response.ok)throw Error("BILLING_HTTP_"+response.status);
 const data=await response.json();if(data.has_more!==false||data.next_cursor!==null||!Array.isArray(data.billing_events))throw Error("BILLING_PAGE_REVIEW");
 if(!data.billing_events.length){console.log("WAN_BILLING_PENDING");return;}
 if(data.billing_events.length!==1)throw Error("BILLING_MULTIPLE");
 const v=data.billing_events[0],when=Date.parse(v.timestamp);
 if(v.request_id!==task||v.endpoint_id!==endpoint||!Number.isFinite(when)||when<start-300000||when>Date.now()+60000||typeof v.cost_total!=="number"||!Number.isFinite(v.cost_total)||v.cost_total<=0||!Number.isSafeInteger(v.cost_estimate_nano_usd)||Math.abs(v.cost_total*1e9-v.cost_estimate_nano_usd)>1)throw Error("BILLING_MISMATCH");
 const micro=Math.ceil(v.cost_estimate_nano_usd/1000),hash=createHash("sha256").update(JSON.stringify(v)).digest("hex");
 const evidence={...row.data.evidence,billing_state:micro<=100000?"verified":"cost_review",actual_micro_usd:micro,receipt_hash:hash,quantity:v.quantity,unit:v.unit};
 const saved=await db.from("studio_video_model_acceptance").update({evidence}).eq("model",model).eq("state","artifact_validated").eq("request_id",task).select("model").maybeSingle();if(saved.error||!saved.data)throw Error("BILLING_SAVE_UNCONFIRMED");
 console.log("WAN_BILLING_EVIDENCE",{actual_micro_usd:micro,state:evidence.billing_state});
})().catch(err=>{console.log("WAN_BILLING_REVIEW",/^[A-Z_0-9]+$/.test(err.message)?err.message:"REVIEW_REQUIRED");process.exitCode=1;});
