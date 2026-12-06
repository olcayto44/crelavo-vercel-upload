import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit,rateLimitResponse} from "@/lib/security";
import {isolatedResultOrigin,validateResultMeta,checkedResultUrl,type ResultMeta} from "@/lib/studio-video-result-library";
import {z} from "zod";
export const runtime="nodejs",dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex,nofollow"}});
const pilotId="magi2-isolated-edit-source-v1";
export async function GET(req:Request){
 if(process.env.VERCEL_ENV==="production"||process.env.NEXT_PUBLIC_SUPABASE_URL!==isolatedResultOrigin||process.env.CRELAVO_STUDIO_VIDEO_EDIT_STATUS_TEST_ENABLED!=="1")return reply({ok:false,code:"result_library_disabled"},503);
 const token=bearerTokenFromRequest(req);if(!token)return reply({ok:false,code:"sign_in"},401);
 const query=new URL(req.url).searchParams,project=z.string().uuid().safeParse(query.get("project")),id=query.get("id");
 if(!project.success||id!==null&&!/^[a-z0-9-]{1,80}$/.test(id))return reply({ok:false,code:"invalid_scope"},400);
 try{
  const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
  if(auth.error||!user?.id||!user.email_confirmed_at)return reply({ok:false,code:"verified_session_required"},401);
  if(user.id!==process.env.CRELAVO_STUDIO_VIDEO_EDIT_QUOTE_CANARY_ID||user.email!=="magi2-customer-acceptance-1@example.com"||user.app_metadata?.crelavo_fixture!=="magi2-two-customer-v1"||user.app_metadata.fixture_slot!==1)return reply({ok:false,code:"test_account_required"},403);
  const limit=rateLimit({key:"studio-result-library:"+user.id,limit:40,windowMs:60000});if(!limit.allowed)return rateLimitResponse(limit.resetAt);
  const p=await db.from("studio_projects").select("id,settings").eq("id",project.data).eq("user_id",user.id).in("category",["video_tools","video_clipping"]).maybeSingle();
  if(p.error||!p.data||p.data.settings?.fixture!==pilotId)return reply({ok:false,code:"project_not_found"},404);
  const prefix=user.id+"/"+project.data+"/",items:ResultMeta[]=[];
  const add=(key:string,label:string,bucket:ResultMeta["bucket"],proof:any,mime:ResultMeta["mime"],durationMs:number,pairId:string|null,reviewRequired:boolean,expectedPath:string)=>{
   if(!proof||proof.private!==true||proof.sha256Verified!==true||proof.objectPath!==expectedPath)return;
   items.push(validateResultMeta({id:key,label,bucket,objectPath:proof.objectPath,sha256:proof.sha256,bytes:proof.bytes,mime,durationMs,pairId,reviewRequired},user.id,project.data));
  };
  const read=async(table:string,key:string,assetBound=false)=>{
   if(assetBound){
    const r=await db.from(table).select("state,asset_id,source_sha256,receipt,output_proof").eq("id",key).eq("user_id",user.id).maybeSingle();
    if(r.error)throw Error("pilot_read");if(!r.data)return null;
    const source=await db.from("studio_video_edit_proofs").select("asset_id").eq("asset_id",r.data.asset_id).eq("project_id",project.data).eq("user_id",user.id).eq("sha256",r.data.source_sha256).maybeSingle();
    if(source.error||!source.data)return null;
    return {state:r.data.state,receipt:r.data.receipt,output_proof:r.data.output_proof};
   }
   const r=await db.from(table).select("state,project_id,receipt,output_proof").eq("id",key).eq("user_id",user.id).maybeSingle();
   if(r.error)throw Error("pilot_read");if(!r.data||r.data.project_id!==project.data)return null;
   return {state:r.data.state,receipt:r.data.receipt,output_proof:r.data.output_proof};
  };
  const bria=await read("studio_video_special_bria_pilot","bria-v3-fixture-1",true);
  if(bria?.state==="verified_technical"&&bria.receipt?.actualMicroUSD===212000&&bria.output_proof?.review?.framesWithMixedAlpha===5)add("background","Transparent video (Bria V3)","studio-video-edit-results",bria.output_proof,"video/webm",bria.output_proof.geometry.durationMs,null,true,prefix+"bria-v3-fixture-1.webm");
  const topaz=await read("studio_video_topaz_pilot","topaz-enhance-fixture-1",true);
  if(topaz?.state==="verified_technical"&&topaz.receipt?.actualMicroUSD===100000)add("enhance","Enhance (Topaz Artemis)","studio-video-edit-results",topaz.output_proof,"video/mp4",topaz.output_proof.duration_ms,null,true,prefix+"topaz-enhance-fixture-1.mp4");
  for(const [table,key,name,cost] of [["studio_video_void_pilot","void-mask-fixture-1","Object removal — explicit mask",50000],["studio_video_void_auto_pilot","void-auto-fixture-1","Object removal — automatic mask",100000]] as const){
   const r=await read(table,key),proof=r?.output_proof?.retimed;
   if(r?.state==="technical_review"&&r.receipt?.actualMicroUSD===cost&&proof?.syntheticColorCheck===true&&proof.frameCount===85&&proof.fps===20&&proof.durationMs===4250)add(key,name,"studio-video-edit-results",proof,"video/mp4",4250,null,true,prefix+key+"-retimed-"+proof.sha256+".mp4");
  }
  const speech=await read("studio_video_scribe_long_pilot","scribe-v2-long-fixture-1");
  if(speech?.state==="verified_technical"&&speech.receipt?.actualMicroUSD===16000&&speech.output_proof?.cueCount===17)add("long-subtitles","65-second subtitle file","studio-private",speech.output_proof,"text/plain",65000,null,true,prefix+"scribe-v2-long-fixture-"+speech.output_proof.sha256+".srt");
  const semantic=await read("studio_video_semantic_highlight_pilot","semantic-scribe-long-v1"),clips=semantic?.output_proof?.clips;
  if(semantic?.state==="verified_technical"&&semantic.receipt?.actualMicroUSD===177&&Array.isArray(clips)&&clips.length===2){
   for(const [i,c] of clips.entries()){
    const pair="semantic-"+i,v=c.video,s=c.captions;
    if(!v||!s||c.durationMs!==4200||c.cueCount!==2)continue;
    const start=items.length;
    add(pair+"-video","AI selected clip "+(i+1),"studio-private",v,"video/mp4",c.durationMs,pair,true,prefix+"semantic-acceptance/clip-"+i+"-"+v.sha256+".mp4");
    add(pair+"-srt","AI selected clip "+(i+1)+" subtitles","studio-private",s,"text/plain",c.durationMs,pair,true,prefix+"semantic-acceptance/captions-"+i+"-"+s.sha256+".srt");
    if(items.length!==start+2)items.splice(start);
   }
  }
  if(id===null)return reply({ok:true,projectId:project.data,items,dispatchEnabled:false,isolated:true});
  const item=items.find(a=>a.id===id);if(!item)return reply({ok:false,code:"result_not_found"},404);
  const bucket=await db.storage.getBucket(item.bucket);if(bucket.error||bucket.data?.public!==false)return reply({ok:false,code:"result_unavailable"},503);
  const signed=await db.storage.from(item.bucket).createSignedUrl(item.objectPath,60);if(signed.error||!signed.data?.signedUrl)return reply({ok:false,code:"result_unavailable"},503);
  checkedResultUrl(item,user.id,project.data,signed.data.signedUrl);
  return reply({ok:true,projectId:project.data,item,url:signed.data.signedUrl,expiresIn:60,dispatchEnabled:false});
 }catch{return reply({ok:false,code:"result_library_unavailable"},503)}
}
