const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {verifiedSpecialDelivery,checkedSpecialDeliveryUrl}=load("src/lib/studio-special-live-delivery.ts");
const owner="11111111-1111-4111-8111-111111111111",project="22222222-2222-4222-8222-222222222222",id="33333333-3333-4333-8333-333333333333",task="44444444-4444-4444-8444-444444444444",asset="55555555-5555-4555-8555-555555555555",sourceSha="a".repeat(64),resultSha="b".repeat(64);
const p={asset_id:asset,user_id:owner,project_id:project,sha256:sourceSha,width:640,height:360,duration_ms:2048,proof_version:1},c={reservation_id:id,task_id:task,actual_micro_usd:10000,evidence:"fal-billing-event:"+"c".repeat(64),outcome:"delivered"},j={reservation_id:id,provider_task_id:task,state:"completed_review"};
for(const operation of ["enhance","background","object","subtitles"]){
 const extension=operation==="background"?"webm":operation==="subtitles"?"srt":"mp4",mime=operation==="background"?"video/webm":operation==="subtitles"?"application/x-subrip":"video/mp4";
 const r={id,user_id:owner,project_id:project,asset_id:asset,operation,state:"settled",source_sha256:sourceSha,estimated_micro_usd:100000};
 const a={reservation_id:id,task_id:task,object_path:owner+"/"+project+"/"+id+"."+extension,sha256:resultSha,bytes:1000,width:640,height:360,duration_ms:2048,mime,proof_version:1};
 const v={reservation_id:id,operation,task_id:task,source_sha256:sourceSha,result_sha256:resultSha,technical_verified:true,audio_preserved:true,semantic_verified:true,alpha_samples:operation==="background"?5:0,alpha_mixed:operation==="background"?5:0,caption_count:operation==="subtitles"?1:0};
 const verify=(rr=r,aa=a,pp=p,cc=c,jj=j,vv=v)=>verifiedSpecialDelivery(rr,aa,pp,cc,jj,vv,owner,project),out=verify();
 const url="https://yahegfagwxvixjnybkaw.supabase.co/storage/v1/object/sign/studio-video-edit-special-results/"+out.path+"?token=fixture";
 assert(checkedSpecialDeliveryUrl(out,owner,project,url));assert.throws(()=>checkedSpecialDeliveryUrl(out,owner,project,url+"&token=duplicate"));
 assert.throws(()=>verify({...r,state:"reserved"}));assert.throws(()=>verify(r,{...a,duration_ms:7084}));assert.throws(()=>verify(r,a,p,c,j,{...v,audio_preserved:false}));assert.throws(()=>verify(r,a,p,c,j,{...v,semantic_verified:false}));assert.throws(()=>verify(r,a,p,{...c,actual_micro_usd:100001}));assert.throws(()=>verify(r,a,{...p,sha256:resultSha}));assert.throws(()=>verify(r,a,p,c,{...j,provider_task_id:asset}));
 const machine={...v,review_method:"machine_fidelity_v2",semantic_verified:false};
 if(operation==="enhance")assert.equal(verify(r,a,p,c,j,machine).operation,"enhance");else assert.throws(()=>verify(r,a,p,c,j,machine));
 assert.throws(()=>verify(r,a,p,c,j,{...machine,semantic_verified:true}));
 if(operation==="background")assert.throws(()=>verify(r,a,p,c,j,{...v,alpha_mixed:1}));
}
console.log("PASS all four special deliveries: owner, cost, exact task, source, media review, alpha and signed URL scope");
