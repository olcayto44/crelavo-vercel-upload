// Read-only production PoYo readiness; never prints credentials or submits a task.
if(process.env.VERCEL_ENV==="production"&&process.env.CRELAVO_POYO_READONLY_QA==="1"){
 const names=["POYO_API_KEY","POYO_KEY","POYOAI_API_KEY","STUDIO_VIDEO_TEST_POYO_KEY"];
 const configured=names.filter(n=>Boolean(process.env[n]?.trim())&&!/^(TODO|your_|change_me)/i.test(process.env[n].trim()));
 const out={environment:"production",configured,canonicalPresent:configured.includes("POYO_API_KEY"),authenticated:false,paidDispatch:false,customerCreditsChanged:false};
 if(out.canonicalPresent){try{const r=await fetch("https://api.poyo.ai/api/user/balance",{method:"GET",headers:{Authorization:"Bearer "+process.env.POYO_API_KEY.trim(),Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(10000)});out.httpStatus=r.status;if(r.ok){const d=await r.json();out.authenticated=d?.code===200&&typeof d?.data?.credits_amount==="number"&&Number.isFinite(d.data.credits_amount);if(out.authenticated){out.credits=d.data.credits_amount;out.minimumMagi2Credits=64;out.minimumBalanceAvailable=out.credits>=64;}}}catch{out.transportUnconfirmed=true;}}
 console.log("POYO_READONLY_QA "+JSON.stringify(out));
}
