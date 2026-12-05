// Only GET a previously completed PoYo task; no provider submission, no wallet changes.
if(process.env.VERCEL_ENV==="production"&&process.env.CRELAVO_POYO_EXISTING_TASK_QA==="1"){
 const out={configured:!!process.env.POYO_API_KEY,authenticated:false,originalTaskVerified:false,paidDispatch:false,customerCreditsChanged:false};
 const task=process.env.CRELAVO_POYO_EXISTING_TASK_ID,key=process.env.POYO_API_KEY;
 if(key&&task&&/^[A-Za-z0-9_-]{1,200}$/.test(task)){try{
 const res=await fetch("https://api.poyo.ai/api/generate/status/"+encodeURIComponent(task),{method:"GET",headers:{Authorization:"Bearer "+key,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(15000)});
 out.httpStatus=res.status;
 if(res.ok){const x=await res.json(),d=x.data;out.authenticated=x.code===200;out.originalTaskVerified=x.code===200&&d?.task_id===task&&d.status==="finished";if(out.originalTaskVerified){out.reportedCredits=typeof d.credits_amount==="number"?d.credits_amount:null;const files=Array.isArray(d.files)?d.files.filter(f=>f.file_type==="video"):[];if(files.length===1){const u=new URL(files[0].file_url);if(u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&!u.hash)out.resultHost=u.hostname;}}}
 }catch{out.transportUnconfirmed=true;}}
 if(process.env.NEXT_PUBLIC_SUPABASE_URL==="https://yahegfagwxvixjnybkaw.supabase.co"&&process.env.SUPABASE_SERVICE_ROLE_KEY&&process.env.ADMIN_EMAIL){try{const {createClient}=await import("@supabase/supabase-js");const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});const email=process.env.ADMIN_EMAIL.trim().toLowerCase();const p=await db.from("profiles").select("id").eq("email",email).limit(2);if(!p.error&&p.data?.length===1){const u=await db.auth.admin.getUserById(p.data[0].id);if(!u.error&&u.data.user?.email_confirmed_at&&u.data.user.email?.trim().toLowerCase()===email){out.ownerVerified=true;const w=await db.from("credit_balances").select("balance,reserved").eq("user_id",p.data[0].id).maybeSingle();out.ownerHasPilotCredits=!w.error&&!!w.data&&Number(w.data.balance)-Number(w.data.reserved)>=600;}}}catch{out.ownerCheckUnconfirmed=true;}}
 console.log("POYO_EXISTING_TASK_QA "+JSON.stringify(out));
}
