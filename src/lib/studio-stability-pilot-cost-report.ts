import {z} from "zod";
const ops=["core","remove_background","erase_object","upscale","conservative_enhance"] as const;
const models={core:"core",remove_background:"edit/remove-background",erase_object:"edit/erase",upscale:"upscale/fast",conservative_enhance:"upscale/conservative"} as const;
const rate={core:3,remove_background:5,erase_object:5,upscale:2,conservative_enhance:40} as const;
const item=z.object({operation:z.enum(ops),state:z.enum(["claimed","artifact_verified","review_required"]),expected_provider_credits:z.number().int().positive(),evidence:z.unknown()});
const proof=z.object({receipt:z.object({provider:z.literal("stability"),model:z.string(),providerRequestId:z.string().regex(/^[A-Za-z0-9_-]{8,160}$/),sha256:z.string().regex(/^[a-f0-9]{64}$/),width:z.number().int().positive().max(4096),height:z.number().int().positive().max(4096)}),privateReadback:z.literal(true),signedReadback:z.literal(true),actualCostVerified:z.literal(false),customerCreditsChanged:z.literal(false),observedAccountCreditDelta:z.number().finite().optional()});
/** Read-only isolated acceptance report. Account balance samples are never cost evidence. */
export function summarizeStabilityPilot(raw:unknown){
 const parsed=z.array(item).max(5).safeParse(raw);
 if(!parsed.success||new Set(parsed.data.map(x=>x.operation)).size!==parsed.data.length)return null;
 const ids=new Set<string>();
 const rows=ops.map(operation=>{
  const row=parsed.data.find(x=>x.operation===operation),p=proof.safeParse(row?.evidence);
  const valid=!!row&&row.state==="artifact_verified"&&row.expected_provider_credits===rate[operation]&&p.success&&p.data.receipt.model===models[operation];
  if(valid&&p.success){if(ids.has(p.data.receipt.providerRequestId))return null;ids.add(p.data.receipt.providerRequestId);}
  return {operation,expectedCredits:rate[operation],estimatedMicroUSD:rate[operation]*10000,technicalState:valid?"artifact_verified":row?.state==="artifact_verified"?"review_required":row?.state??"not_started",requestId:valid&&p.success?p.data.receipt.providerRequestId:null,dimensions:valid&&p.success?[p.data.receipt.width,p.data.receipt.height]:null,balanceSample:valid&&p.success?p.data.observedAccountCreditDelta??null:null,actualMicroUSD:null,costState:"independent_evidence_required" as const};
 });
 if(rows.some(x=>x===null))return null;
 return {rows,estimatedTotalMicroUSD:550000,actualTotalMicroUSD:null,settlementEnabled:false,dispatchEnabled:false};
}

// The separate Enhance journal has a flat receipt shape. Only allowlisted fields
// are normalized; this does not manufacture reviewed billing evidence.
export function normalizeStabilityEnhanceRow(raw:unknown){
 const parsed=z.object({state:z.enum(["claimed","artifact_verified","review_required"]),expected_provider_credits:z.literal(40),evidence:z.object({model:z.string().optional(),providerRequestId:z.string().optional(),sha256:z.string().optional(),width:z.number().optional(),height:z.number().optional(),privateReadback:z.boolean().optional(),signedReadback:z.boolean().optional(),actualCostVerified:z.boolean().optional(),customerCreditsChanged:z.boolean().optional(),observedAccountCreditDelta:z.number().optional()})}).safeParse(raw);
 if(!parsed.success)return null;const p=parsed.data,e=p.evidence;
 return {operation:"conservative_enhance",state:p.state,expected_provider_credits:40,evidence:{receipt:{provider:"stability",model:e.model,providerRequestId:e.providerRequestId,sha256:e.sha256,width:e.width,height:e.height},privateReadback:e.privateReadback,signedReadback:e.signedReadback,actualCostVerified:e.actualCostVerified,customerCreditsChanged:e.customerCreditsChanged,observedAccountCreditDelta:e.observedAccountCreditDelta}};
}
