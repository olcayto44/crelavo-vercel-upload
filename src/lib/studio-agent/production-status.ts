import {z} from "zod";
import {websiteCreditDeliveryProof} from "../assistant-work/website-paid-delivery";
const uuid=z.string().uuid(),hash=z.string().regex(/^[a-f0-9]{64}$/);
const binding=z.object({id:uuid,user_id:uuid,category_id:z.literal("website"),production_id:uuid});
const row=z.object({id:uuid,user_id:uuid,production_type:z.literal("website"),status:z.string(),generation_status:z.string(),reserved_credits:z.number().int().nonnegative(),estimated_credits:z.number().int().positive(),updated_at:z.string(),output_json:z.object({websiteAssistant:z.object({phase:z.string(),planHash:hash,approvedHash:hash.nullable().optional()}),websiteBillingMode:z.unknown().optional(),websiteBillingPending:z.unknown().optional(),charged:z.unknown().optional(),websiteFiles:z.unknown().optional()})});
const hold=z.object({production_id:uuid,user_id:uuid,plan_hash:hash,credits:z.number().int().positive(),state:z.enum(["reserved","settled","released","reconcile_required"])});
type Deps={authenticate:()=>Promise<string|null>;loadBinding:(user:string,project:string)=>Promise<unknown>;loadProduction:(user:string,id:string)=>Promise<unknown>;loadReservation:(user:string,id:string)=>Promise<unknown>;loadAIJob?:(user:string,id:string)=>Promise<unknown>;loadPaidJob?:(user:string,id:string)=>Promise<unknown>;now?:()=>number};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
const fail=(status:number,code:string)=>json({ok:false,code,safeToRetryAutomatically:false},status);
export async function handleProductionStatus(request:Request,d:Deps){
 if(request.method!=="GET")return fail(405,"method_not_allowed");
 let user:string|null;try{user=await d.authenticate();}catch{return fail(503,"authentication_unavailable");}
 if(!user||!uuid.safeParse(user).success)return fail(401,"sign_in");
 const q=new URL(request.url).searchParams;
 if(q.getAll("projectId").length!==1||q.getAll("projectSource").length>1||Array.from(q.keys()).some(k=>k!=="projectId"&&k!=="projectSource"))return fail(400,"invalid_request");
 const id=uuid.safeParse(q.get("projectId"));if(!id.success)return fail(400,"invalid_request");
 const source=q.get("projectSource")??"studio_project";
 if(source!=="studio_project"&&source!=="website_production")return fail(400,"invalid_request");
 try{
 let productionId=id.data;
 if(source==="studio_project"){
  const b=binding.safeParse(await d.loadBinding(user,id.data));
  if(!b.success||b.data.id!==id.data||b.data.user_id!==user)return fail(404,"project_not_found");
  productionId=b.data.production_id;
 }
 const p=row.safeParse(await d.loadProduction(user,productionId));
 if(!p.success||p.data.id!==productionId||p.data.user_id!==user)return fail(404,"production_not_found");
 const r=p.data,a=r.output_json.websiteAssistant;
 const raw=await d.loadReservation(user,r.id),h=hold.safeParse(raw);
 let stage="reconciliation_required",creditState="unconfirmed",deliveryAvailable=false;
 const valid=h.success&&h.data.production_id===r.id&&h.data.user_id===user&&h.data.plan_hash===a.planHash&&h.data.credits===r.estimated_credits;
 const approved=a.approvedHash===a.planHash;
 const jobRaw=d.loadAIJob?await d.loadAIJob(user,r.id):null;
 const jobSchema=z.object({production_id:uuid,user_id:uuid,plan_hash:hash,state:z.enum(["queued","claimed","artifact_cost_pending","reconcile_required","settled"])});
 const job=jobSchema.safeParse(jobRaw);
 const jobValid=job.success&&job.data.production_id===r.id&&job.data.user_id===user&&job.data.plan_hash===a.planHash;
 const stale=!Number.isFinite(Date.parse(r.updated_at))||(d.now??Date.now)()-Date.parse(r.updated_at)>5*60*1000;
 if(raw===null&&r.reserved_credits===0&&r.status==="pending"&&a.phase==="approved"&&approved){stage="approved";creditState="not_reserved";}
 else if(valid&&h.data.state==="reserved"&&r.reserved_credits===h.data.credits&&approved&&!stale){
   if(a.phase==="reserved"&&r.status==="pending"){stage="credits_reserved";creditState="reserved";}
   else if(a.phase==="generating"&&r.status==="in_production"&&r.generation_status==="provider_generating"){stage="generating";creditState="reserved";}
   else if(a.phase==="awaiting_payment"&&r.generation_status==="completed"){stage="settlement_pending";creditState="reserved";}
 }
 else if(valid&&approved&&a.phase==="ready"&&r.generation_status==="completed"&&websiteCreditDeliveryProof(r,h.data)){
   const files=r.output_json.websiteFiles;
   if(Array.isArray(files)&&files.some(f=>f&&f.path==="index.html"&&typeof f.content==="string"&&f.content.trim())){stage="ready";creditState="settled";deliveryAvailable=true;}
 }
 else if(valid&&approved&&h.data.state==="released"&&r.reserved_credits===0&&r.status==="failed"&&a.phase==="generation_failed"&&r.generation_status==="failed"){stage="failed_released";creditState="released";}
 if(jobRaw!==null){
  if(!jobValid){stage="reconciliation_required";creditState="unconfirmed";deliveryAvailable=false;}
  else if(valid&&approved&&h.data.state==="reserved"&&r.reserved_credits===h.data.credits&&job.data.state==="queued"&&a.phase==="reserved"){stage="queued";creditState="reserved";deliveryAvailable=false;}
  else if(valid&&approved&&h.data.state==="reserved"&&r.reserved_credits===h.data.credits&&job.data.state==="artifact_cost_pending"&&a.phase==="generating"){stage="provider_cost_pending";creditState="reserved";deliveryAvailable=false;}
  else if(job.data.state==="reconcile_required"||(job.data.state==="claimed"&&stale)||job.data.state!=="settled"&&deliveryAvailable){stage="reconciliation_required";creditState="unconfirmed";deliveryAvailable=false;}
 }
 const paidRaw=d.loadPaidJob?await d.loadPaidJob(user,r.id):null;
 const paid=z.object({production_id:uuid,user_id:uuid,plan_hash:hash,credits:z.number().int().positive(),state:z.enum(["queued","waiting_credits","claimed","ready","review","cancelled","expired"]),updated_at:z.string()}).safeParse(paidRaw);
 const paidValid=paid.success&&paid.data.production_id===r.id&&paid.data.user_id===user&&paid.data.plan_hash===a.planHash&&paid.data.credits===r.estimated_credits&&approved;
 if(paidRaw!==null&&!deliveryAvailable){
  if(!paidValid){stage="reconciliation_required";creditState="unconfirmed";}
  else if(paid.data.state==="review"||paid.data.state==="ready"){
   // A worker review or claimed-ready row without a verified delivery is not
   // an active generation. Preserve any hold; never offer another paid attempt.
   if(stage!=="failed_released"){stage="reconciliation_required";creditState="unconfirmed";}
  }
  else if(stage==="approved"){
   if(paid.data.state==="queued")stage="queued";
   else if(paid.data.state==="waiting_credits")stage="waiting_credits";
   else if(paid.data.state==="expired")stage="queue_expired";
   else if(paid.data.state==="cancelled")stage="queue_cancelled";
   else if(paid.data.state==="claimed"&&Number.isFinite(Date.parse(paid.data.updated_at))&&(d.now??Date.now)()-Date.parse(paid.data.updated_at)<=5*60*1000)stage="queued";
   else{stage="reconciliation_required";creditState="unconfirmed";}
  }
  else if(["cancelled","expired","queued","waiting_credits"].includes(paid.data.state)&&["credits_reserved","generating","settlement_pending","provider_cost_pending"].includes(stage)){
   // A pre-dispatch queue state cannot coexist with an active reservation.
   stage="reconciliation_required";creditState="unconfirmed";
  }
 }
 // The existing execution is synchronous. These are observed milestones, never
 // percentages, estimated completion times, a claimed worker lease or a retry instruction.
 return json({ok:true,projectId:id.data,productionId:r.id,stage,creditState,deliveryAvailable,updatedAt:r.updated_at,queueMode:paidValid?"durable_paid_job":jobValid?"durable_ai_job":"synchronous",safeToRetryAutomatically:false,...(deliveryAvailable?{previewUrl:"/api/productions/"+r.id+"/delivery?file=preview",deliveryZipUrl:"/api/productions/"+r.id+"/delivery?file=zip"}:{})});
 }catch{return fail(503,"production_status_unavailable");}
}
