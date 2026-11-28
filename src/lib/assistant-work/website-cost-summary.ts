import {estimateWebsiteImageReceipt} from "./website-premium-media";
import type {ImageReceipt} from "../studio-agent/image-provider";
type TextReceipt={provider:string;model:string;requestId:string;estimatedMicroUSD:number;policyVersion:string};
type PageReceipt={pageSlug:string;receipt:ImageReceipt;estimatedMicroUSD:number;invoicePending:true};
export function buildWebsiteCostSummary(text:TextReceipt[],hero:ImageReceipt|null,pages:PageReceipt[],maximumMicroUSD:number){
 if(!Number.isSafeInteger(maximumMicroUSD)||maximumMicroUSD<1||maximumMicroUSD>250000||!text.length||text.length>2||pages.length>5)throw Error("website_cost_summary_invalid");
 const ids=new Set<string>();
 const register=(id:string)=>{if(typeof id!=="string"||!(/^[A-Za-z0-9_-]{8,200}$/).test(id)||ids.has(id))throw Error("website_cost_receipt_duplicate_or_invalid");ids.add(id)};
 let textEstimatedMicroUSD=0,imageEstimatedMicroUSD=0;
 for(const r of text){
  if(r.provider!=="openai"||r.model!=="gpt-6.1-terra"||r.policyVersion!=="website-paid-v2"||!Number.isSafeInteger(r.estimatedMicroUSD)||r.estimatedMicroUSD<1||r.estimatedMicroUSD>50000)throw Error("website_text_receipt_invalid");
  register(r.requestId);textEstimatedMicroUSD+=r.estimatedMicroUSD;
 }
 if(pages.length){
  if(!hero||!pages.some(p=>p.pageSlug==="home"&&p.receipt.providerRequestId===hero.providerRequestId)||new Set(pages.map(p=>p.pageSlug)).size!==pages.length)throw Error("website_image_receipt_coverage");
  for(const p of pages){register(p.receipt.providerRequestId);const cost=estimateWebsiteImageReceipt(p.receipt);if(p.invoicePending!==true||p.estimatedMicroUSD!==cost)throw Error("website_image_receipt_cost_mismatch");imageEstimatedMicroUSD+=cost;}
 }else if(hero){register(hero.providerRequestId);imageEstimatedMicroUSD=estimateWebsiteImageReceipt(hero);}
 const estimatedMicroUSD=textEstimatedMicroUSD+imageEstimatedMicroUSD;
 if(estimatedMicroUSD>maximumMicroUSD)throw Error("website_cost_summary_over_budget");
 return {version:"website-cost-summary-v1" as const,currency:"USD" as const,textCalls:text.length,imageCalls:pages.length||(hero?1:0),receiptCount:ids.size,textEstimatedMicroUSD,imageEstimatedMicroUSD,estimatedMicroUSD,maximumMicroUSD,actualMicroUSD:null,invoiceState:"pending_reconciliation" as const};
}

// Database JSON is untrusted. The existing cost builder validates receipt identity,
// policy, bounded estimates, duplicates, coverage and recomputed image cost.
export function reconstructStoredWebsiteCostSummary(text:unknown,hero:unknown,pages:unknown){
 if(!Array.isArray(text)||!Array.isArray(pages)||!text.every(x=>x&&typeof x==="object"&&!Array.isArray(x))||!pages.every(x=>x&&typeof x==="object"&&!Array.isArray(x))||(hero!=null&&(typeof hero!=="object"||Array.isArray(hero))))throw Error("website_stored_cost_receipts_invalid");
 return buildWebsiteCostSummary(text as TextReceipt[],(hero??null) as ImageReceipt|null,pages as PageReceipt[],250000);
}
