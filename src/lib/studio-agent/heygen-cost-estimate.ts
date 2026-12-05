import {z} from "zod";
// Published self-serve API rates, checked 2026-12-04.
// Estimates only; not a provider-side spending cap, invoice or customer tariff.
export const HEYGEN_RATE_VERSION="heygen-selfserve-20261204";
export const HEYGEN_RATE_SOURCE="https://help.heygen.com/en/articles/10060327-heygen-api-pricing-credits-explained";
const seconds=z.number().finite().positive().max(60);
const schema=z.discriminatedUnion("operation",[
 z.strictObject({operation:z.literal("avatar_video"),engine:z.enum(["avatar_iii","avatar_iv","avatar_v"]),avatarType:z.enum(["digital_twin","photo_avatar","studio_avatar"]),durationSeconds:seconds}),
 z.strictObject({operation:z.literal("audio_lipsync"),mode:z.enum(["speed","precision"]),durationSeconds:seconds}),
 z.strictObject({operation:z.literal("video_translate"),mode:z.enum(["audio_only","speed","precision"]),durationSeconds:seconds})
]);
export function estimateHeyGenCost(raw:unknown){
 const v=schema.parse(raw);
 let rate:number,routeAvailable=true;
 if(v.operation==="avatar_video"){
  if(v.engine==="avatar_iii"){rate=v.avatarType==="digital_twin"?600000:990000;routeAvailable=false;}
  else if(v.engine==="avatar_iv")rate=v.avatarType==="photo_avatar"?2310000:4830000;
  else {if(v.avatarType!=="digital_twin")throw Error("rate_not_verified");rate=7200000;}
 }else if(v.operation==="audio_lipsync")rate=v.mode==="speed"?840000:1740000;
 else rate=v.mode==="audio_only"?570000:v.mode==="speed"?810000:1500000;
 const billedDurationUpperEstimate=Math.ceil(v.durationSeconds);
 return {rateVersion:HEYGEN_RATE_VERSION,rateMicroUSDPerMinute:rate,estimatedMicroUSD:Math.ceil(rate*billedDurationUpperEstimate/60),routeAvailable,providerCapVerified:false,customerChargeAuthorized:false,actualCostVerified:false,dispatchEnabled:false};
}
