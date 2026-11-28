import {createHash} from "node:crypto";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {z} from "zod";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co",bucket="model-rehearsal-delivery";
const enabled=()=>process.env.VERCEL_ENV==="preview"&&process.env.MODEL_REHEARSAL_ENABLED==="true"&&(process.env.NEXT_PUBLIC_SUPABASE_URL??process.env.NEXT_PUBLIC_SUPABASE??"").trim().replace(/\/$/,"")===origin&&!!process.env.MODEL_MEDIA_PILOT_USER_ID;
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
async function auth(req:Request){
 if(!enabled())return null;
 const token=bearerTokenFromRequest(req);if(!token)return null;
 const db=supabaseAdmin(),{data,error}=await db.auth.getUser(token);
 return !error&&data.user?.id===process.env.MODEL_MEDIA_PILOT_USER_ID?{db,owner:data.user.id}:null;
}
const fields="job_id,state,progress,test_credits,reservation_state,actual_micro_usd,created_at,updated_at";
export async function GET(req:Request){
 try{
 const a=await auth(req);if(!a)return reply({enabled:false});
 const id=new URL(req.url).searchParams.get("delivery");
 if(id!==null){
 if(!z.string().uuid().safeParse(id).success)return reply({error:"INVALID_ID"},400);
 const r=await a.db.from("model_rehearsal_runs").select("state,reservation_state,delivery_key,delivery_bytes,delivery_sha256").eq("user_id",a.owner).eq("job_id",id).maybeSingle();
 if(r.error||r.data?.state!=="ready"||r.data.reservation_state!=="settled"||r.data.delivery_key!==a.owner+"/"+id+"/rehearsal.mp4")return reply({error:"NOT_READY"},404);
 const config=await a.db.storage.getBucket(bucket);if(config.error||config.data?.public!==false)return reply({error:"STORAGE_UNAVAILABLE"},503);
 const storage=a.db.storage.from(bucket);
 if(new URL(req.url).searchParams.get("editor")==="1"){
 const bytes=r.data.delivery_bytes,digest=r.data.delivery_sha256;
 if(!Number.isSafeInteger(bytes)||bytes<1||bytes>3000000||typeof digest!=="string"||!(/^[0-9a-f]{64}$/).test(digest))return reply({error:"DELIVERY_UNAVAILABLE"},503);
 const file=await storage.download(r.data.delivery_key);
 if(file.error||!file.data||file.data.size!==bytes)return reply({error:"DELIVERY_UNAVAILABLE"},503);
 const buffer=await file.data.arrayBuffer();
 if(createHash("sha256").update(Buffer.from(buffer)).digest("hex")!==digest)return reply({error:"DELIVERY_INTEGRITY_FAILED"},503);
 return new Response(buffer,{headers:{"Content-Type":"video/mp4","Content-Length":String(bytes),"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Crelavo-Synthetic":"true","Content-Disposition":'attachment; filename="crelavo-test-rehearsal.mp4"'}});
 }
 const preview=await storage.createSignedUrl(r.data.delivery_key,120),download=await storage.createSignedUrl(r.data.delivery_key,120,{download:"crelavo-test-rehearsal.mp4"});
 if(preview.error||download.error)return reply({error:"DELIVERY_UNAVAILABLE"},503);
 return reply({preview:preview.data.signedUrl,download:download.data.signedUrl,synthetic:true,expiresIn:120});
 }
 const r=await a.db.from("model_rehearsal_runs").select(fields).eq("user_id",a.owner).order("created_at",{ascending:false}).limit(20);
 const w=await a.db.from("model_rehearsal_wallets").select("balance,reserved").eq("user_id",a.owner).maybeSingle();
 if(r.error||w.error)return reply({error:"STORAGE_UNAVAILABLE"},503);
 return reply({enabled:true,synthetic:true,renderingEnabled:false,runs:r.data,wallet:w.data??null});
 }catch{return reply({error:"STORAGE_UNAVAILABLE"},503)}
}
export async function POST(req:Request){
 if(!enabled())return reply({error:"REHEARSAL_DISABLED"},503);
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({error:"INVALID_ORIGIN"},403);
 try{
 const a=await auth(req);if(!a)return reply({error:"SIGN_IN"},401);
 const reader=req.body?.getReader();if(!reader)return reply({error:"INVALID_INPUT"},400);
 let size=0;const chunks:Uint8Array[]=[];try{for(;;){const v=await reader.read();if(v.done)break;size+=v.value.length;if(size>1024){await reader.cancel();return reply({error:"INVALID_INPUT"},400)}chunks.push(v.value)}}finally{reader.releaseLock()}
 const parsed=z.union([z.object({jobId:z.string().uuid(),acceptSynthetic:z.literal(true)}).strict(),z.object({jobId:z.string().uuid(),action:z.literal("cancelQueued")}).strict()]).safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
 if(!parsed.success)return reply({error:"INVALID_INPUT"},400);
 const rpc="action" in parsed.data?"model_rehearsal_cancel_queued":"model_rehearsal_reserve";
 const r=await a.db.rpc(rpc,{p_user:a.owner,p_job:parsed.data.jobId});
 if(r.error)return reply({error:"REHEARSAL_NOT_AVAILABLE"},409);
 if(!r.data||r.data.user_id!==a.owner)return reply({error:"STORAGE_UNAVAILABLE"},503);
 return reply({jobId:r.data.job_id,state:r.data.state,synthetic:true,renderingEnabled:false});
 }catch{return reply({error:"INVALID_OR_UNAVAILABLE"},400)}
}
