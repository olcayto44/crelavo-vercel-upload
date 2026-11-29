import {createHash} from "node:crypto";
import {z} from "zod";
import {websiteRevisionCommercialPlan} from "./website-revision-commercial-plan";
import {applySavedPaidRevision,type PaidRevisionReceipt} from "./website-paid-revision";
import {prepareWebsiteRevisionContext,type WebsiteRevisionContext} from "./studio-agent/website-revision-context";
import {renderPaidWebsiteDesign} from "./website-paid-design";
import type {WebsiteDesignSpecInput} from "./website-design-schema";
const hash=(s:string|Buffer)=>createHash("sha256").update(s).digest("hex");
const receiptSchema=z.strictObject({model:z.string(),requestId:z.string().regex(/^chatcmpl-[a-zA-Z0-9_-]{1,150}$/),estimatedMicroUSD:z.number().int().positive()});
const approvalSchema=z.strictObject({jobId:z.string().uuid(),owner:z.string().uuid(),projectId:z.string().uuid(),version:z.number().int().positive(),planHash:z.string().regex(/^[a-f0-9]{64}$/),credits:z.number().int().positive(),maximumMicroUSD:z.number().int().positive()});
export type WebsiteRevisionApproval= z.infer<typeof approvalSchema>;
// Candidate ONLY: this prepares proof, not permission to charge, reserve, or call a provider.
// A future transactional adapter must use a separately approved tariff and owned job,
// lock the current saved project, verify the claim, and persist delivery + settlement atomically.
export function websiteRevisionDeliveryProof(args:{approval:WebsiteRevisionApproval;context:WebsiteRevisionContext;instruction:string;receipt:PaidRevisionReceipt;proposal:unknown;limit:number;media:unknown;scope:WebsiteDesignSpecInput["industryScope"]}){
 const a=approvalSchema.parse(args.approval),context=prepareWebsiteRevisionContext({siteId:args.context.siteId,version:args.context.version,design:args.context.design});
 if(context.baseHash!==args.context.baseHash||a.projectId!==context.siteId||a.version!==context.version)throw Error("revision_delivery_scope_changed");
 const candidate=websiteRevisionCommercialPlan(context,args.instruction,a.owner,0);
 if(a.planHash!==candidate.planHash||a.credits!==candidate.minimumCandidateCredits||a.maximumMicroUSD!==candidate.maximumProviderMicroUSD)throw Error("revision_delivery_quote_changed");
 const receipt=receiptSchema.parse(args.receipt);
 if(receipt.model!==candidate.model||receipt.estimatedMicroUSD>a.maximumMicroUSD)throw Error("revision_delivery_receipt_invalid");
 const design=applySavedPaidRevision(context,{state:"proposed",proposal:args.proposal});
 const rendered=renderPaidWebsiteDesign(design,args.limit,args.media,args.scope);
 const artifact=JSON.stringify({version:"website-revision-proof-v1",jobId:a.jobId,projectId:a.projectId,owner:a.owner,baseVersion:a.version,baseHash:context.baseHash,planHash:a.planHash,proposal:args.proposal,renderedDesignHash:rendered.hash});
 if(Buffer.byteLength(artifact)>100000)throw Error("revision_delivery_proof_too_large");
 return {approval:a,artifactBase64:Buffer.from(artifact).toString("base64"),receipt:{provider:"openai",model:receipt.model,providerRequestId:receipt.requestId,estimatedMicroUSD:receipt.estimatedMicroUSD,sha256:hash(artifact),planHash:a.planHash,renderedDesignHash:rendered.hash,invoiceVerified:false as const},chargeEnabled:false as const,dispatchEnabled:false as const};
}
