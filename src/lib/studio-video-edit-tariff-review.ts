// Commercial tariff review only. The public plan catalogue is not payment proof.
import {draftVideoEditCommercialQuote,type VideoEditCommercialInput} from "./studio-video-edit-special-provider";
import {createHash} from "node:crypto";
import {z} from "zod";
const positive=z.number().int().positive().max(1000000000000),nonnegative=z.number().int().nonnegative().max(1000000000000);
const source=z.strictObject({planId:z.string().min(1).max(100),currency:z.literal("USD"),grossMicroUSD:positive,netMicroUSD:nonnegative,grantedCredits:positive,receiptEvidence:z.string().regex(/^[a-f0-9]{64}$/),verified:z.literal(true)});
const terms=z.strictObject({version:z.string().regex(/^[a-zA-Z0-9._-]{1,64}$/),sources:z.array(source).min(1).max(100),requiredPlanIds:z.array(z.string().min(1).max(100)).min(1).max(100),variableOverheadMicroUSD:nonnegative,marginBasisPoints:z.number().int().min(0).max(9999)});
export function reviewVideoEditTariff(input:VideoEditCommercialInput,raw:unknown){
 const t=terms.parse(raw);
 const required=new Set(t.requiredPlanIds),seen=new Set<string>(),evidence=new Set<string>();
 if(required.size!==t.requiredPlanIds.length)throw Error("Duplicate required plan");
 for(const p of t.sources){
  if(!required.has(p.planId)||seen.has(p.planId)||evidence.has(p.receiptEvidence)||p.netMicroUSD>p.grossMicroUSD)throw Error("Payment evidence conflict");
  seen.add(p.planId);evidence.add(p.receiptEvidence);
 }
 if(seen.size!==required.size)throw Error("Incomplete eligible plan coverage");
 // Conservative floor across all verified eligible packages, including discounted grants.
 const floor=Math.min(...t.sources.map(p=>Math.floor(p.netMicroUSD/p.grantedCredits)));
 if(floor<=0)throw Error("Zero net credit proceeds; subsidized credits require separate budget");
 const quote=draftVideoEditCommercialQuote(input,{netMicroUSDPerCredit:floor,variableOverheadMicroUSD:t.variableOverheadMicroUSD,marginBasisPoints:t.marginBasisPoints});
 const hash=createHash("sha256").update(JSON.stringify({version:t.version,input,terms:{...t,sources:[...t.sources].sort((a,b)=>a.planId.localeCompare(b.planId)),requiredPlanIds:[...t.requiredPlanIds].sort()},quote})).digest("hex");
 return {...quote,tariffVersion:t.version,reviewHash:hash,netCreditFloorMicroUSD:floor,verifiedPlanCount:seen.size,commercialTariffApproved:false as const};
}
