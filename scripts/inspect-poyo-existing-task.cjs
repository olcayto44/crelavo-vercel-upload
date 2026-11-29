const {createClient}=require("@supabase/supabase-js");
async function main(){
 if(process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_GIT_COMMIT_REF!=="feat/crelavo-premium-v3-20261128"||process.env.STUDIO_POYO_TEST_ENABLED!=="true")return;
 const dbUrl="https://bwzxdxqgrgbsvndinmrv.supabase.co",job="5c85c1f7-9f88-4f68-b681-70f028a98ce3";
 if(process.env.STUDIO_POYO_TEST_DATABASE_URL!==dbUrl||process.env.STUDIO_POYO_TEST_JOB_ID!==job||!process.env.STUDIO_AGENT_TEST_SERVICE_KEY||!process.env.POYO_API_KEY)throw Error("config");
 const db=createClient(dbUrl,process.env.STUDIO_AGENT_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const q=await db.from("central_poyo_runs").select("task_id,state").eq("job_id",job).eq("user_id",process.env.STUDIO_POYO_TEST_USER_ID).eq("ordinal",0).maybeSingle();
 if(q.error)throw Error("journal");
 if(q.data?.state!=="review"||q.data?.task_id!=="499KC31YGKAMPVW0")return;
 const res=await fetch("https://api.poyo.ai/api/generate/status/"+q.data.task_id,{headers:{Authorization:"Bearer "+process.env.POYO_API_KEY},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
 if(!res.ok){console.log("POYO READONLY STATUS HTTP",res.status);return;}
 const body=await res.json(),d=body.data??{};
 const files=Array.isArray(d.files)?d.files:[];
 const safe={code:body.code,status:typeof d.status==="string"&&/^[a-z_]{1,40}$/.test(d.status)?d.status:"unknown",taskMatches:d.task_id===q.data.task_id,taskPresent:d.task_id!==undefined,creditsType:typeof d.credits_amount,creditsMatch:Number(d.credits_amount)===64,fileCount:files.length,files:files.slice(0,4).map(f=>{let u;try{u=new URL(f.file_url)}catch{}return {type:typeof f.file_type==="string"&&/^[a-z_]{1,20}$/.test(f.file_type)?f.file_type:"unknown",https:u?.protocol==="https:",originApproved:u?.origin==="https://storage.poyo.ai",hostname:u?.protocol==="https:"&&/^[a-z0-9.-]+$/.test(u.hostname)?u.hostname:"invalid"}})};
 console.log("POYO READONLY STATUS",JSON.stringify(safe));
 const f=files.find(x=>x.file_type==="video");
 if(d.status!=="finished"||!f)return;
 const u=new URL(f.file_url);
 if(u.origin!=="https://storage.poyo.ai"||u.username||u.password)return;
 const media=await fetch(u.href,{method:"HEAD",redirect:"manual",signal:AbortSignal.timeout(15000)});
 console.log("POYO READONLY MEDIA",JSON.stringify({http:media.status,type:media.headers.get("content-type"),length:Number(media.headers.get("content-length")??0)}));
}
main().catch(()=>{console.log("POYO READONLY DIAGNOSTIC UNAVAILABLE")});
