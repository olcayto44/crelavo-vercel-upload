import {createHash} from "node:crypto";
import {z} from "zod";
export const specialCustomerOperation=z.enum(["enhance","background","object","subtitles"]);
export type SpecialCustomerOperation=z.infer<typeof specialCustomerOperation>;
export const specialCustomerModels={enhance:"topaz/upscale/video/precision",background:"bria/video/background-removal/v3",object:"bria/bria_video_eraser/erase/mask",subtitles:"fal-ai/elevenlabs/speech-to-text/scribe-v2"} as const;
const uuid=z.string().uuid(),sha=z.string().regex(/^[a-f0-9]{64}$/);
export const objectMaskRef=z.string().regex(/^mask:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[a-f0-9]{64}$/);
const request=z.strictObject({owner:uuid,project:uuid,asset:uuid,operation:specialCustomerOperation,prompt:z.string().trim().min(1).max(500).nullable()});
const proof=z.object({asset_id:uuid,user_id:uuid,project_id:uuid,sha256:sha,duration_ms:z.number().int().min(1).max(5000),width:z.number().int().min(1).max(3840),height:z.number().int().min(1).max(3840),bytes:z.number().int().min(32).max(50000000),mime:z.literal("video/mp4"),proof_version:z.literal(1),verified_at:z.string()});
const tariff=z.object({id:uuid,version:z.string().min(1).max(100),operation:specialCustomerOperation,model:z.string(),enabled:z.literal(true),max_seconds:z.number().int().min(1).max(5)});
const terms=z.object({tariff_id:uuid,billing_basis:z.enum(["rounded_seconds","bounded_job"]),cost_per_unit_micro_usd:z.number().int().min(1).max(700000),credits_per_unit:z.number().int().min(1).max(100000),max_duration_ms:z.number().int().min(500).max(5000),max_pixels:z.number().int().min(1).max(8294400),max_edge:z.number().int().min(1).max(3840),account_rate_evidence:sha,commercial_evidence:sha,commercial_basis:z.enum(["verified_net","provisional_budgeted"]).default("verified_net"),provider_acceptance_evidence:sha,net_credit_floor_micro_usd:z.number().int().positive().max(2147483647),overhead_per_job_micro_usd:z.number().int().nonnegative().max(2147483647),margin_bps:z.number().int().min(0).max(9999),approved:z.literal(true)});
const digest=(v:unknown)=>createHash("sha256").update(JSON.stringify(v)).digest("hex");
export function specialCustomerQuote(raw:unknown,pRaw:unknown,tRaw:unknown,sRaw:unknown,available:number,now=Date.now()){
 const r=request.parse(raw),p=proof.parse(pRaw),t=tariff.parse(tRaw),s=terms.parse(sRaw),age=now-Date.parse(p.verified_at);
 if((r.operation==="object")!==(r.prompt!==null)||r.operation==="object"&&!objectMaskRef.safeParse(r.prompt).success||r.owner!==p.user_id||r.project!==p.project_id||r.asset!==p.asset_id||!Number.isFinite(age)||age<0||age>86400000||t.operation!==r.operation||t.model!==specialCustomerModels[r.operation]||s.tariff_id!==t.id||p.duration_ms>Math.min(t.max_seconds*1000,s.max_duration_ms)||p.width*p.height>s.max_pixels||Math.max(p.width,p.height)>s.max_edge||r.operation==="object"&&(p.duration_ms<500||p.duration_ms>=5000)||(s.billing_basis==="rounded_seconds")!==(r.operation==="background"||r.operation==="object"))throw Error("special_quote_scope");
 if(!Number.isSafeInteger(available)||available<0)throw Error("wallet_scope");
 const units=s.billing_basis==="rounded_seconds"?Math.ceil(p.duration_ms/1000):1,credits=units*s.credits_per_unit,cost=units*s.cost_per_unit_micro_usd;
 if(cost>700000||BigInt(credits)*BigInt(s.net_credit_floor_micro_usd)*BigInt(10000-s.margin_bps)<(BigInt(cost)+BigInt(s.overhead_per_job_micro_usd))*BigInt(10000))throw Error("special_quote_margin");
 const planHash=digest({version:"special-customer-quote-v1",r,p:{...p,verified_at:undefined},t,s,credits,cost});
 return {credits,cost,planHash,tariffId:t.id,tariffVersion:t.version,sourceSha:p.sha256,operation:r.operation,model:t.model,sourceDurationMs:p.duration_ms,creditCheck:{ok:available>=credits,available,required:credits,shortfall:Math.max(0,credits-available)}};
}
const identity=z.strictObject({id:uuid,owner:uuid,project:uuid,sourceSha:sha,quoteHash:sha,operation:specialCustomerOperation,prompt:z.string().trim().min(1).max(500).nullable()});
export function specialCustomerIdentity(raw:unknown){
 const r=identity.parse(raw);if((r.operation==="object")!==(r.prompt!==null)||r.operation==="object"&&!objectMaskRef.safeParse(r.prompt).success)throw Error("special_request_scope");
 return {r,model:specialCustomerModels[r.operation],requestHash:digest({version:"special-customer-request-v1",r,model:specialCustomerModels[r.operation]})};
}
