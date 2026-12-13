import {exclusiveInfluencers,exclusiveLocations,exclusiveVoiceModes,exclusiveFormats,exclusiveCommercialIdentityStatus} from "@/lib/studio-agent/exclusive-influencers";
import {exclusivePortraits} from "@/lib/studio-agent/exclusive-portraits.server";
import {exclusivePoseSlots,exclusivePoseTargets} from "@/lib/studio-agent/exclusive-pose-contract";
import {exclusiveAcceptedPoses} from "@/lib/studio-agent/exclusive-poses.server";
import {exclusiveModelArchives} from "@/lib/studio-agent/exclusive-model-archives.server";
export const dynamic="force-dynamic";
export async function GET(){
 const models=exclusiveInfluencers.map(({slug,name,country,gender,age,ageGroup,niches,status,identityVersion,voiceStatus,productionEnabled,allowedFormats})=>({slug,name,country,gender,age,ageGroup,niches,status,identityVersion,voiceStatus,productionEnabled,allowedFormats,commercialIdentityStatus:exclusiveCommercialIdentityStatus(slug),archiveRegistered:Object.hasOwn(exclusiveModelArchives,slug)&&exclusiveModelArchives[slug].version===identityVersion,poses:ageGroup==='child'?[]:exclusivePoseSlots.flatMap(([id,tr,en])=>Object.hasOwn(exclusiveAcceptedPoses,slug+'/'+id)?[{id,tr,en,url:`/api/studio/exclusive-influencers/pose/${slug}/${id}`}]:[]),portraitUrl:Object.hasOwn(exclusivePortraits,slug)?`/api/studio/exclusive-influencers/portrait/${slug}`:null}));
 return Response.json({ok:true,collection:"Crelavo Exclusive",models,locations:exclusiveLocations,voiceModes:exclusiveVoiceModes,formats:exclusiveFormats,poseSlots:exclusivePoseSlots.map(([id,tr,en])=>({id,tr,en})),poseTargets:exclusivePoseTargets,productionEnabled:false,spend:false},{headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex,nofollow"}});
}
