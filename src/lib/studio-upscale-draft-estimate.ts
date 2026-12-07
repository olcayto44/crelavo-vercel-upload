import {z} from "zod";
import {upscaleGeometryEligible,VIDEO_EDIT_MODELS} from "./studio-video-edit-provider-plan";
const targets=["1080p","2k","4k"] as const;
const proof=z.object({asset_id:z.string().uuid(),project_id:z.string().uuid(),user_id:z.string().uuid(),width:z.number().int().positive().max(3840),height:z.number().int().positive().max(3840),duration_ms:z.number().int().positive().max(5000),bytes:z.number().int().min(32).max(50000000),mime:z.literal("video/mp4"),sha256:z.string().regex(/^[a-f0-9]{64}$/),proof_version:z.literal(1),verified_at:z.string()});
const tariff=z.object({version:z.string(),operation:z.literal("upscale"),target:z.enum(targets),model:z.literal(VIDEO_EDIT_MODELS.upscale),micro_usd_per_second:z.number().int().positive().max(28800),credits_per_second:z.number().int().positive().max(100000),min_billable_seconds:z.literal(1),max_seconds:z.literal(5),enabled:z.literal(false)});
export function buildUpscaleDraftEstimate(raw:unknown,tariffs:unknown,scope:{owner:string;project:string;asset:string;bytes:number},now=Date.now()){
 const p=proof.parse(raw),rows=z.array(tariff).length(3).parse(tariffs),verified=Date.parse(p.verified_at);
 if(p.user_id!==scope.owner||p.project_id!==scope.project||p.asset_id!==scope.asset||p.bytes!==scope.bytes||p.width*p.height>8294400||!Number.isFinite(verified)||verified>now||now-verified>86400000)throw Error("source_scope");
 if(new Set(rows.map(r=>r.target)).size!==3||rows.some(r=>r.version!=="draft-upscale-"+r.target+"-v1"))throw Error("draft_tariff_scope");
 const seconds=Math.ceil(p.duration_ms/1000);
 return {durationMs:p.duration_ms,width:p.width,height:p.height,billableSeconds:seconds,estimates:targets.map(target=>{
  const t=rows.find(r=>r.target===target)!;
  return {target,eligible:upscaleGeometryEligible(p.width,p.height,target),credits:seconds*t.credits_per_second};
 }),binding:false as const,paidDispatch:false as const};
}

// Read-only balance preflight. The authenticated server supplies the wallet;
// a draft estimate is never a reservation, an approved tariff or a dispatch.
export function upscaleDraftCreditPreflight(raw:unknown,estimate:ReturnType<typeof buildUpscaleDraftEstimate>){
 const wallet=z.object({balance:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),reserved:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)}).safeParse(raw);
 if(!wallet.success||wallet.data.reserved>wallet.data.balance)return {available:null,estimates:estimate.estimates.map(x=>({...x,shortfall:null}))};
 const available=wallet.data.balance-wallet.data.reserved;
 return {available,estimates:estimate.estimates.map(x=>({...x,shortfall:x.eligible?Math.max(0,x.credits-available):null}))};
}
