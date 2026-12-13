import {exclusiveInfluencers,exclusiveLocations,exclusiveVoiceModes,exclusiveFormats} from "@/lib/studio-agent/exclusive-influencers";
export const dynamic="force-dynamic";
export async function GET(){
 const models=exclusiveInfluencers.map(({slug,name,country,gender,age,ageGroup,niches,status,identityVersion,voiceStatus,productionEnabled,allowedFormats})=>({slug,name,country,gender,age,ageGroup,niches,status,identityVersion,voiceStatus,productionEnabled,allowedFormats}));
 return Response.json({ok:true,collection:"Crelavo Exclusive",models,locations:exclusiveLocations,voiceModes:exclusiveVoiceModes,formats:exclusiveFormats,productionEnabled:false,spend:false},{headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex,nofollow"}});
}
