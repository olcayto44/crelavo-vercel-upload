// A one-use launch setup operation. No production service key is exported into a preview.
const t=process.env.BUSINESS_RELEASE_STORAGE_TICKET,a=process.env.BUSINESS_RELEASE_STORAGE_ANON;
if(process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="release/business-managed-20261205"&&/^[a-f0-9]{64}$/.test(t??"")&&a){
 try{const r=await fetch("https://yahegfagwxvixjnybkaw.supabase.co/functions/v1/business-storage-acceptance-once",{method:"POST",headers:{Authorization:"Bearer "+a,apikey:a,"Content-Type":"application/json"},body:JSON.stringify({ticket:t}),redirect:"error",signal:AbortSignal.timeout(120000)});
 const d=await r.json();if(r.ok&&d.ok===true&&d.results?.length===2&&d.results.every(x=>x.private&&x.signed_upload&&x.sha256&&x.anonymous_denied&&x.signed_download&&x.fixture_removed))console.log("PASS BUSINESS_RELEASE_STORAGE: private production buckets, signed upload/download, SHA256, anonymous denied, fixtures removed.");else console.log("Business release storage not confirmed. HTTP "+r.status+". Inspect database evidence.");
 }catch{console.log("Business release storage transport not confirmed. Inspect database evidence.");}
}
