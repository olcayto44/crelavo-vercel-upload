import {exclusiveInfluencers,exclusiveLocations,exclusiveVoiceModes,exclusiveFormats} from "@/lib/studio-agent/exclusive-influencers";
import {exclusivePortraits} from "@/lib/studio-agent/exclusive-portraits.server";
import {exclusivePoseSlots,exclusivePoseTargets} from "@/lib/studio-agent/exclusive-pose-contract";
export const dynamic="force-dynamic";
export async function GET(){
 const models=exclusiveInfluencers.map(({slug,name,country,gender,age,ageGroup,niches,status,identityVersion,voiceStatus,productionEnabled,allowedFormats})=>({slug,name,country,gender,age,ageGroup,niches,status,identityVersion,voiceStatus,productionEnabled,allowedFormats,portraitUrl:Object.hasOwn(exclusivePortraits,slug)?`/api/studio/exclusive-influencers/portrait/${slug}`:null}));
 return Response.json({ok:true,collection:"Crelavo Exclusive",models,locations:exclusiveLocations,voiceModes:exclusiveVoiceModes,formats:exclusiveFormats,poseSlots:exclusivePoseSlots.map(([id,tr,en])=>({id,tr,en})),poseTargets:exclusivePoseTargets,productionEnabled:false,spend:false},{headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex,nofollow"}});
}
