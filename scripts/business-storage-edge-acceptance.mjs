// One-use, exact-preview-only acceptance. Service role stays inside the test project's Edge Function.
const ticket=process.env.BUSINESS_STORAGE_ACCEPTANCE_TICKET,anon=process.env.BUSINESS_STORAGE_ACCEPTANCE_ANON;
if(process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_GIT_COMMIT_REF!=="feat/business-completion-20261205"||!ticket||!anon){console.log("Business private storage acceptance: no exact preview ticket; skipped.");process.exit(0);}
if(!/^[0-9a-f]{64}$/.test(ticket)){console.log("Business private storage acceptance: invalid ticket; skipped.");process.exit(0);}
try{
 const r=await fetch("https://bwzxdxqgrgbsvndinmrv.supabase.co/functions/v1/business-storage-acceptance-once",{method:"POST",headers:{Authorization:"Bearer "+anon,apikey:anon,"Content-Type":"application/json"},body:JSON.stringify({ticket}),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(120000)});
 const d=await r.json();
 if(r.ok&&d.ok===true&&Array.isArray(d.results)&&d.results.length===2&&d.results.every(x=>x.private===true&&x.signed_upload===true&&x.sha256===true&&x.anonymous_denied===true&&x.signed_download===true&&x.fixture_removed===true)){console.log("PASS BUSINESS_MANAGED_STORAGE: two private buckets, signed upload/download, SHA256, anon denied, cleanup");}
 else console.log("Business private storage acceptance: not confirmed, HTTP "+r.status+"; inspect isolated database evidence. No secrets logged.");
}catch{console.log("Business private storage acceptance: transport not confirmed; inspect isolated database evidence.");}
