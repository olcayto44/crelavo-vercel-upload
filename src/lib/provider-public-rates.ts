// Public list prices, observed 2026-12-26. Not account invoices or settlement evidence.
export const publicProviderRates={
 image:{model:"gpt-image-2.6-sunburst",textInput:5,imageInput:8,imageOutput:30},
 review:{model:"gpt-6-luna",input:0.1,output:0.5,longInput:0.2,longOutput:0.75,longThreshold:272000},
 poyoMagi:{providerCreditsPerSecond:14,microUsdPerSecond:70000}
} as const;
export const publicRateObservedAt="2026-12-26";
type TokenUsage={input_tokens?:unknown;output_tokens?:unknown;total_tokens?:unknown;input_tokens_details?:{text_tokens?:unknown;image_tokens?:unknown};output_tokens_details?:{text_tokens?:unknown;image_tokens?:unknown}};
const count=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0&&n<=10000000;
// Rates expressed as USD/million tokens equal microUSD/token. Full uncached rate is conservative.
export function estimateImageUsage(raw:unknown){
 const u=raw as TokenUsage|null|undefined,t=u?.input_tokens_details?.text_tokens,i=u?.input_tokens_details?.image_tokens,o=u?.output_tokens;
 if(!count(t)||!count(i)||!count(o)||o===0||u?.input_tokens!==t+i||u?.total_tokens!==t+i+o)return null;
 if(u.output_tokens_details&&(u.output_tokens_details.text_tokens!==0||u.output_tokens_details.image_tokens!==o))return null;
 return {model:publicProviderRates.image.model,estimatedMicroUsd:t*5+i*8+o*30,verified:false as const,rateObservedAt:publicRateObservedAt};
}
export function estimateReviewUsage(raw:unknown){
 const u=raw as {prompt_tokens?:unknown;completion_tokens?:unknown;total_tokens?:unknown}|null|undefined,p=u?.prompt_tokens,c=u?.completion_tokens;
 if(!count(p)||!count(c)||p===0||c===0||u?.total_tokens!==p+c)return null;
 return {model:publicProviderRates.review.model,estimatedMicroUsd:p>publicProviderRates.review.longThreshold?Math.ceil((p*20+c*75)/100):Math.ceil((p+c*5)/10),verified:false as const,rateObservedAt:publicRateObservedAt};
}
export function estimateMagiListPrice(seconds:number){
 if(!Number.isInteger(seconds)||seconds<4||seconds>30)return null;
 return {providerCredits:seconds*publicProviderRates.poyoMagi.providerCreditsPerSecond,estimatedMicroUsd:seconds*publicProviderRates.poyoMagi.microUsdPerSecond,approved:false as const};
}
