import "server-only";
import {createHash} from "node:crypto";
import {z} from "zod";
import {centralVideoQuote} from "@/lib/studio-agent/central-video-policy";
import {businessAllowanceWindow} from "@/lib/business-whop-event";
import {creativePackages} from "@/lib/ecommerce-creative-packages";
import {supabaseAdmin} from "@/lib/supabase";
export const creativeVideoInput=z.strictObject({prompt:z.string().trim().min(10).max(1500),duration:z.number().int().min(5).max(30),aspect:z.enum(["16:9","9:16","1:1"])});
// Same central tariff and model as Studio, but no normal wallet authorization or provider call.
export async function businessVideoQuote(owner:string,raw:unknown){
 const input=creativeVideoInput.parse(raw),db=supabaseAdmin(),now=new Date().toISOString();
 const terms=await db.from("business_creative_terms").select("id,package_id,billing,starts_at,ends_at,videos_limit,seconds_limit").eq("user_id",owner).eq("status","active").lte("starts_at",now).gt("ends_at",now).limit(2);
 if(terms.error)throw Error("creative_storage_unavailable");
 if(terms.data?.length!==1)throw Error("creative_term_review_required");
 const t=terms.data[0],p=creativePackages.find(p=>p.id===t.package_id);
 if(!p||(t.billing!=="monthly"&&t.billing!=="annual"))throw Error("creative_package_unverified");
 if(input.duration<p.minSeconds||input.duration>p.maxSeconds)throw Error("creative_duration_outside_package");
 const w=businessAllowanceWindow(t.starts_at,t.ends_at,now,t.billing);
 if(!w)throw Error("creative_period_unverified");
 const [period,budget,jobs]=await Promise.all([
 db.from("business_creative_periods").select("videos_used,videos_reserved,seconds_used,seconds_reserved,videos_limit,seconds_limit").eq("term_id",t.id).eq("user_id",owner).eq("period_index",w.index).maybeSingle(),
 db.from("business_creative_video_budgets").select("cap_micro_usd,evidence_ref").eq("term_id",t.id).eq("user_id",owner).eq("period_index",w.index).maybeSingle(),
 db.from("business_creative_video_jobs").select("actual_micro_usd,estimate_micro_usd",{count:"exact"}).eq("term_id",t.id).eq("user_id",owner).eq("period_index",w.index).limit(1001)
 ]);
 if(period.error||budget.error||jobs.error)throw Error("creative_storage_unavailable");
 if(!budget.data)throw Error("creative_video_budget_unapproved");
 if(jobs.count===null||jobs.count!==(jobs.data?.length??0)||jobs.count>1000)throw Error("creative_cost_review_required");
 const row=period.data;
 if(row&&(row.videos_limit!==t.videos_limit||row.seconds_limit!==t.seconds_limit))throw Error("creative_balance_review_required");
 const videos=t.videos_limit-(row?.videos_used??0)-(row?.videos_reserved??0),seconds=t.seconds_limit-(row?.seconds_used??0)-(row?.seconds_reserved??0);
 const spent=(jobs.data??[]).reduce((sum,j)=>sum+Number(j.actual_micro_usd??j.estimate_micro_usd),0),cap=Number(budget.data.cap_micro_usd);
 if(![videos,seconds,spent,cap].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error("creative_balance_review_required");
 const quote=centralVideoQuote({modelId:"magi-2",packId:"controlled_1080p_video_test",...input},owner,0);
 if(quote.providerCostMicroUSD!==input.duration*80000)throw Error("creative_tariff_changed");
 const combined=await db.rpc("business_check_media_budget",{p_user:owner,p_term:t.id,p_period:w.index,p_add:quote.providerCostMicroUSD});
 if(combined.error&&!['creative_media_budget_unapproved','creative_media_cost_limit'].includes(combined.error.message))throw Error("creative_cost_review_required");
 const blockers=[...(combined.error?[combined.error.message]:[]),...(videos<1||seconds<input.duration?["insufficient_allowance"]:[]),...(spent+quote.providerCostMicroUSD>cap?["cost_limit"]:[]),...(!quote.providerConfigured?["provider_not_configured"]:[])];
 const hash=createHash("sha256").update(JSON.stringify({version:"business-video-v1",term:t.id,index:w.index,central:quote.planHash,cap,evidence:budget.data.evidence_ref,cost:quote.providerCostMicroUSD})).digest("hex");
 return {termId:t.id,quoteHash:hash,modelId:quote.modelId,provider:quote.provider,duration:input.duration,aspect:input.aspect,period:w,providerCostMicroUSD:quote.providerCostMicroUSD,remainingVideos:videos,remainingSeconds:seconds,blockers,quoteEligible:blockers.length===0,dispatchEnabled:false as const};
}
