import { createClient } from "@supabase/supabase-js";
import { createHash, timingSafeEqual } from "node:crypto";
import { parseVerifiedResultSrt } from "@/lib/studio-video-result-library";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const origin = "https://yahegfagwxvixjnybkaw.supabase.co";
const gate = "special_independent_review_openai_pilot_v1";
const fixture = "cb673132-9b8a-4f6c-b159-9af4b52b641d";
const sourceSha = "d6bb6c2d5e2d842be4481aa3da2406a6c73bee46c70c81d63d6fb7e883071ccd";
const resultSha = "5aded6bd9f7f4f08adac4904dcf4420a441dcbba1fe34e34bf5594b8ff4e8b35";
const audioSha = "b2062111f967ff101cb3216bd82bf4f430bc743f7013c6a3b845c922e2d2291d";
const model = "gpt-transcribe";
const policy = "independent-edit-review-shadow-v1";
const hash = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");
const words = (s: string) => s.normalize("NFC").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
const reply = (status: number) => Response.json({ ok: status === 200 }, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
 if (process.env.VERCEL_ENV !== "production" || !process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.OPENAI_API_KEY) return reply(404);
 const token = req.headers.get("authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
 if (!token) return reply(404);
 const db = createClient(origin, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
 const k = gate + ":" + fixture;
 try {
  const [g, c, r, a, v] = await Promise.all([
   db.from("platform_configs").select("value").eq("key",gate).maybeSingle(),
   db.from("platform_configs").select("value").eq("key",k).maybeSingle(),
   db.from("studio_video_edit_reservations").select("id,operation,state,source_sha256,user_id,project_id").eq("id",fixture).single(),
   db.from("studio_video_edit_artifacts").select("sha256,object_path,duration_ms").eq("reservation_id",fixture).single(),
   db.from("studio_video_edit_delivery_reviews").select("semantic_verified,source_sha256,result_sha256").eq("reservation_id",fixture).single()
  ]);
  const cfg=g.data?.value, claim=c.data?.value;
  if ([g,c,r,a,v].some(x=>x.error) || !cfg || !claim || !r.data || !a.data || !v.data) return reply(404);
  if (cfg.enabled!==true || cfg.policy!==policy || cfg.mode!=="subtitle_only" || cfg.capMicroUSD!==10000 || !(Date.parse(cfg.expiresAt)>Date.now()) ||
      claim.state!=="claimed" || claim.model!==model || claim.audioSha!==audioSha || !/^[a-f0-9]{64}$/.test(claim.tokenHash) ||
      !(Date.parse(claim.expiresAt)>Date.now()) || !timingSafeEqual(Buffer.from(hash(token),"hex"),Buffer.from(claim.tokenHash,"hex"))) return reply(404);
  if (r.data.state!=="settled" || r.data.operation!=="subtitles" || r.data.source_sha256!==sourceSha ||
      a.data.sha256!==resultSha || a.data.duration_ms!==3008 || !v.data.semantic_verified || v.data.source_sha256!==sourceSha || v.data.result_sha256!==resultSha) return reply(409);
  const project=await db.from("studio_projects").select("title,user_id").eq("id",r.data.project_id).single();
  if(project.error || project.data?.title!=="Synthetic four edit acceptance only" || project.data?.user_id!==r.data.user_id) return reply(409);
  const len=Number(req.headers.get("content-length"));
  if(!Number.isInteger(len)||len<44||len>160100||req.headers.get("content-type")!=="audio/wav") return reply(400);
  const wav=Buffer.from(await req.arrayBuffer());
  if(wav.length!==len||hash(wav)!==audioSha) return reply(400);
  const bucket=await db.storage.getBucket("studio-video-edit-special-results");
  if(bucket.error||bucket.data?.public!==false) return reply(409);
  const sr=await db.storage.from("studio-video-edit-special-results").download(a.data.object_path);
  if(sr.error||!sr.data||sr.data.size>250000) return reply(409);
  const srt=Buffer.from(await sr.data.arrayBuffer());
  if(hash(srt)!==resultSha) return reply(409);
  const cues=parseVerifiedResultSrt(srt.toString("utf8"),a.data.duration_ms);
  const lock=await db.from("platform_configs").insert({key:k+":dispatch",value:{state:"claimed",model,fixture,sourceSha,resultSha,audioSha,capMicroUSD:10000,claimedAt:new Date().toISOString()},description:"One irreversible synthetic transcription dispatch; no customer settlement"}).select("key").single();
  if(lock.error) return reply(409);
  const form=new FormData();
  form.append("model",model);
  form.append("file",new Blob([new Uint8Array(wav)],{type:"audio/wav"}),"synthetic.wav");
  form.append("response_format","json");
  const result=await fetch("https://api.openai.com/v1/audio/transcriptions",{method:"POST",redirect:"error",headers:{Authorization:"Bearer "+process.env.OPENAI_API_KEY},body:form,signal:AbortSignal.timeout(35000)});
  const requestId=result.headers.get("x-request-id");
  const base={model,policy,fixture,sourceSha,resultSha,audioSha,requestId:requestId&&/^req_[a-zA-Z0-9_-]{1,128}$/.test(requestId)?requestId:null,httpStatus:result.status,completedAt:new Date().toISOString(),estimatedMicroUSD:226,actualMicroUSD:null,capMicroUSD:10000,costBasis:"public_list_price_estimate_not_invoice"};
  const save=async(value:object)=>db.from("platform_configs").update({value}).eq("key",k+":dispatch").select("key").single();
  if(!result.ok){await save({...base,state:"provider_failed",semanticApproval:false});return reply(502);}
  const reader=result.body?.getReader();if(!reader)return reply(502);
  const parts:Uint8Array[]=[];let size=0;
  try{while(true){const next=await reader.read();if(next.done)break;size+=next.value.byteLength;if(size>64000)throw Error("scope");parts.push(next.value);}}finally{await reader.cancel().catch(()=>{});}
  const out=JSON.parse(Buffer.concat(parts).toString("utf8"));
  if(typeof out.text!=="string"||out.text.length>10000){await save({...base,state:"invalid_result",semanticApproval:false});return reply(502);}
  const aWords=words(cues.map(c=>c.text).join(" ")), bWords=words(out.text);
  const exact=aWords.length>=3&&aWords.length<=100&&aWords.length===bWords.length&&aWords.every((w,i)=>w===bWords[i]);
  const negative=words("Completely unrelated replacement words");
  const negativeRejected=negative.length!==bWords.length||negative.some((w,i)=>w!==bWords[i]);
  const saved=await save({...base,state:"completed",evidence:{decision:exact&&negativeRejected?"candidate":"manual_review",wordCount:aWords.length,independentWordCount:bWords.length,exactWordAgreement:exact,negativeRejected,timingIndependentlyVerified:false},semanticApproval:false});
  return reply(saved.error?502:200);
 }catch{return reply(502);}
}
