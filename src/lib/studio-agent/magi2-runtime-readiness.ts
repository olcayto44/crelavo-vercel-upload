import "server-only";
import {existsSync} from "node:fs";
import ffmpeg from "ffmpeg-static";
import {supabaseAdmin} from "@/lib/supabase";
import {customerVideoWorkerEnabled} from "./customer-video-config";
const key="magi2_worker_readiness_v1";
type Db=ReturnType<typeof supabaseAdmin>;
type Evidence={checkedAt:string;deployment:string;providerCheckedAt:string|null;providerState:"ready"|"insufficient"|"unconfirmed"|"disabled";workerReady:boolean;ffmpegReady:boolean};
export async function readMagi2Readiness(db:Db){
 try{
  const r=await db.from("platform_configs").select("value").eq("key",key).maybeSingle();
  if(r.error||!r.data?.value)return null;
  const v=r.data.value as Partial<Evidence>;
  if(typeof v.checkedAt!=="string"||typeof v.deployment!=="string"||!["ready","insufficient","unconfirmed","disabled"].includes(String(v.providerState)))return null;
  return v as Evidence;
 }catch{return null}
}
const current=(value:string|null,minutes:number)=>{if(!value)return false;const age=Date.now()-Date.parse(value);return Number.isFinite(age)&&age>=0&&age<minutes*60000};
export async function magi2RuntimeReady(db:Db){
 const v=await readMagi2Readiness(db);
 return !!v&&!!process.env.VERCEL_GIT_COMMIT_SHA&&v.deployment===process.env.VERCEL_GIT_COMMIT_SHA&&current(v.checkedAt,6)&&current(v.providerCheckedAt,15)&&v.providerState==="ready"&&v.workerReady===true&&v.ffmpegReady===true;
}
// Invoked only after authenticated production cron authorization. Read-only provider
// balance request, at most once per 10 minutes on the same deployment. Never generates.
export async function recordMagi2Readiness(db:Db=supabaseAdmin()){
 if(process.env.VERCEL_ENV!=="production"||!process.env.VERCEL_GIT_COMMIT_SHA)return;
 const deployment=process.env.VERCEL_GIT_COMMIT_SHA,old=await readMagi2Readiness(db);
 const workerReady=customerVideoWorkerEnabled(),ffmpegReady=!!ffmpeg&&existsSync(ffmpeg);
 let providerCheckedAt:string|null=null,providerState:Evidence["providerState"]="disabled";
 if(workerReady&&ffmpegReady){
  if(old?.deployment===deployment&&current(old.providerCheckedAt,10)){providerCheckedAt=old.providerCheckedAt;providerState=old.providerState;}
  else {
   providerCheckedAt=new Date().toISOString();providerState="unconfirmed";
   try{
    const r=await fetch("https://api.poyo.ai/api/user/balance",{headers:{Authorization:"Bearer "+process.env.POYO_API_KEY!,Accept:"application/json"},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)});
    if(r.ok){const d=await r.json(),balance=d.data?.credits_amount;if(d.code===200&&typeof balance==="number"&&Number.isFinite(balance)&&balance>=0)providerState=balance>=64?"ready":"insufficient";}
   }catch{/* retain unconfirmed; never log credentials or response body */}
  }
 }
 const now=new Date().toISOString(),value:Evidence={checkedAt:now,deployment,providerCheckedAt,providerState,workerReady,ffmpegReady};
 const r=await db.from("platform_configs").upsert({key,value,description:"MAGI-2 production cron and read-only provider balance evidence",updated_at:now},{onConflict:"key"});
 if(r.error)throw Error("readiness_write_unconfirmed");
}
