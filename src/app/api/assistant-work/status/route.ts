import {NextRequest,NextResponse} from "next/server";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {pollMediaJob} from "@/lib/assistant-work/runMediaEngine";
import {rateLimit} from "@/lib/security";
import {z} from "zod";
export const runtime="nodejs";export const dynamic="force-dynamic";
const response=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(req:NextRequest){
 if(req.headers.get("origin")!==new URL(req.url).origin)return response({ok:false,code:"origin"},403);
 const token=bearerTokenFromRequest(req);if(!token)return response({ok:false,code:"sign_in"},401);
 try{
 const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
 if(auth.error||!user?.id||!(user.email_confirmed_at||user.confirmed_at))return response({ok:false,code:"sign_in"},401);
 if(!rateLimit({key:"legacy-media-status:"+user.id,limit:30,windowMs:60000}).allowed)return response({ok:false,code:"rate_limit"},429);
 const body=await req.json().catch(()=>({}));const id=z.string().uuid().safeParse(body.productionId);
 if(!id.success)return response({ok:false,code:"owned_production_required"},400);
 const row=await db.from("production_requests").select("id,production_type,provider_job_id,status,generation_status,preview_url,output_json").eq("id",id.data).eq("user_id",user.id).maybeSingle();
 if(row.error)return response({ok:false,code:"status_unavailable"},503);
 const p=row.data;if(!p||p.output_json?.assistant!==true)return response({ok:false,code:"owned_production_required"},404);
 const taskId=p.provider_job_id||p.output_json?.taskId||p.output_json?.task_id;
 if(typeof taskId!=="string"||!taskId||taskId.length>4096)return response({ok:false,code:"saved_provider_task_required"},409);
 if(p.generation_status==="ready"&&typeof p.preview_url==="string"&&p.preview_url.startsWith("https://"))return response({ok:true,status:"ready",productionId:p.id,taskId,mediaUrl:p.preview_url,audioStatus:p.output_json?.audioStatus??"not_requested"});
 // A poll must never spend, replace the model, or run audio generation.
 const result=await pollMediaJob(p.production_type,taskId);
 if(result.status==="failed")return response({ok:false,status:"failed",code:"provider_reconciliation_required",message:"Provider outcome requires review. No automatic replacement or retry.",productionId:p.id,taskId},409);
 if(result.status!=="ready"||!result.mediaUrl)return response({ok:true,status:"queued",productionId:p.id,taskId});
 // Legacy output is only a provider preview. A verified private artifact and settlement
 // must be created by a central worker before calling it a completed delivery.
 return response({ok:true,status:"queued",code:"delivery_verification_required",productionId:p.id,taskId,message:"Provider output is available; private delivery verification is pending."});
 }catch{return response({ok:false,code:"status_unavailable"},503)}
}
