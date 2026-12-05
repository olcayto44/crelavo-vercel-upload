import {z} from "zod";
import {dispatchWebsiteAdapter} from "./production-adapter";
import {websiteProductionQuote} from "./production-routing";
const uuid=z.string().uuid(),hash=z.string().regex(/^[a-f0-9]{64}$/);
const common={categoryId:z.literal("website"),projectId:uuid,planHash:hash,projectSource:z.enum(["studio_project","website_production"]).optional()};
const input=z.union([z.strictObject({...common,action:z.literal("quote")}),z.strictObject({...common,action:z.literal("cancel_queue")}),z.strictObject({...common,action:z.literal("dispatch"),confirmProduction:z.literal(true),quoteHash:hash,approvedCredits:z.number().int().positive(),deferUntilCredits:z.literal(true).optional()})]);
const studio=z.object({id:uuid,user_id:uuid,category_id:z.literal("website"),production_id:uuid});
const website=z.object({id:uuid,user_id:uuid,production_type:z.literal("website"),status:z.string(),estimated_credits:z.number().int().positive(),output_json:z.object({websiteAssistant:z.object({phase:z.string(),planHash:hash,approvedHash:hash,packId:z.string(),credits:z.number().int().positive()})})});
type Deps={authenticate:()=>Promise<string|null>;loadStudio:(userId:string,projectId:string)=>Promise<unknown>;loadWebsite:(userId:string,productionId:string)=>Promise<unknown>;adapter:Parameters<typeof dispatchWebsiteAdapter>[3];enqueue?:(userId:string,productionId:string,planHash:string,credits:number)=>Promise<string>;cancelQueue?:(userId:string,productionId:string,planHash:string)=>Promise<boolean>};
const fail=(status:number,code:string)=>Response.json({ok:false,code,executionReady:false,safeToRetryAutomatically:false},{status,headers:{"Cache-Control":"no-store"}});
// Explicit user request only. Never invoke from generated assistant tool calls.
export async function handleProductionDispatch(request:Request,d:Deps){
 if(request.method!=="POST")return fail(405,"method_not_allowed");
 let userId:string|null;try{userId=await d.authenticate();}catch{return fail(503,"authentication_unavailable");}
 if(!userId||!uuid.safeParse(userId).success)return fail(401,"sign_in");
 if(Number(request.headers.get("content-length")||0)>4096)return fail(413,"request_too_large");
 let raw:unknown;
 const reader=request.body?.getReader();if(!reader)return fail(400,"invalid_json");
 try{const chunks:Uint8Array[]=[];let size=0;for(;;){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>4096){await reader.cancel().catch(()=>{});return fail(413,"request_too_large");}chunks.push(part.value);}
 raw=JSON.parse(Buffer.concat(chunks,size).toString("utf8"));
 }catch{return fail(400,"invalid_json");}finally{reader.releaseLock();}
 const q=input.safeParse(raw);if(!q.success)return fail(400,"explicit_production_confirmation_required");
 if(q.data.action==="dispatch"&&!d.adapter.enabled())return fail(503,"central_website_production_disabled");
 // The normal Website workspace persists its identity in production_requests.
 // Select that path explicitly, never on a failed Studio lookup. Both paths
 // independently verify the owner and persisted approval below.
 let productionId=q.data.projectId;
 if(q.data.projectSource!=="website_production"){
  let b:unknown;try{b=await d.loadStudio(userId,q.data.projectId);}catch{return fail(503,"production_storage_unavailable");}
  const p=studio.safeParse(b);if(!p.success||p.data.id!==q.data.projectId||p.data.user_id!==userId)return fail(404,"project_not_found");
  productionId=p.data.production_id;
 }
 let w:unknown;try{w=await d.loadWebsite(userId,productionId);}catch{return fail(503,"production_storage_unavailable");}
 const r=website.safeParse(w);if(!r.success||r.data.user_id!==userId||r.data.id!==productionId)return fail(404,"website_project_not_found");
 const projectId=q.data.projectId;
 const a=r.data.output_json.websiteAssistant;
 if(q.data.action==="cancel_queue"){
  if(!d.cancelQueue)return fail(503,"website_queue_unavailable");
  if(a.planHash!==q.data.planHash)return fail(409,"website_current_approval_required");
  try{if(!await d.cancelQueue(userId,productionId,q.data.planHash))return fail(409,"website_queue_not_cancellable");return Response.json({ok:true,state:"cancelled",productionId,chargedCredits:0},{headers:{"Cache-Control":"no-store"}});}catch{return fail(503,"website_queue_unconfirmed");}
 }
 if(a.planHash!==q.data.planHash||a.approvedHash!==q.data.planHash||!(["approved","reserved","awaiting_payment"].includes(a.phase)||(a.phase==="ready"&&r.data.status==="ready")))return fail(409,"website_current_approval_required");
 let quote:ReturnType<typeof websiteProductionQuote>;
 try{quote=websiteProductionQuote({userId,projectId:projectId,productionId:productionId,planHash:a.planHash,packId:a.packId,storedCredits:a.credits,estimatedCredits:r.data.estimated_credits});}catch{return fail(409,"website_tariff_or_scope_changed");}
 if(q.data.action==="quote")return Response.json({ok:true,...quote,dispatchEnabled:d.adapter.enabled(),queueEnabled:!!d.enqueue&&d.adapter.enabled()},{headers:{"Cache-Control":"no-store"}});
 if(q.data.quoteHash!==quote.quoteHash||q.data.approvedCredits!==quote.credits)return fail(409,"production_quote_changed");
 if(q.data.deferUntilCredits===true){
  if(!d.enqueue)return fail(503,"website_queue_disabled");
  try{
   const state=await d.enqueue(userId,productionId,a.planHash,quote.credits);
   if(state==="queued"||state==="waiting_credits"||state==="claimed")return Response.json({ok:true,state,productionId,chargedCredits:0,executionReady:false,safeToRetryAutomatically:false},{status:202,headers:{"Cache-Control":"no-store"}});
   return fail(409,"website_queue_status_requires_review");
  }catch{return fail(503,"website_queue_unconfirmed");}
 }
 const context={source:"verified_server",userId,categoryId:"website",projectId:projectId,ownerUserId:userId,scopes:["produce"],creditAccount:"production",currentPlanHash:a.planHash,approval:{projectId:projectId,categoryId:"website",planHash:a.approvedHash,account:"production",source:"explicit_user_confirmation"},confirmedRestoreRevision:null,ownedMaterialIds:[]};
 const binding={userId,studioProjectId:projectId,productionId:productionId,categoryId:"website",planHash:a.planHash,approvalSource:"persisted_website_approval"};
 const result=await dispatchWebsiteAdapter({tool:"generate_website",args:{planHash:q.data.planHash}},context,binding,d.adapter);
 if(result.state==="ready"&&result.chargedCredits!==quote.credits)return fail(409,"production_charge_reconciliation_required");
 const ok=result.state==="ready"||result.state==="already_ready";
 return Response.json({ok,...result,executionReady:false},{status:ok?200:result.state==="failed_released"?502:result.state==="reconciliation_required"?409:result.state==="not_dispatched"&&result.code==="insufficient_credits"?402:403,headers:{"Cache-Control":"no-store"}});
}
