import {z} from "zod";
import {exclusiveInfluencers,exclusiveCommercialIdentityStatus,exclusiveLocations,exclusiveVoiceModes} from "./exclusive-influencers";
import {exclusivePoseSlots} from "./exclusive-pose-contract";
const uuid=z.string().uuid(),poseIds=exclusivePoseSlots.map(p=>p[0]) as [string,...string[]];
export const exclusiveDraftInput=z.strictObject({
 action:z.literal("prepare_exclusive"),model:z.string().regex(/^[a-z][a-z-]{0,63}$/),version:z.number().int().positive(),pose:z.union([z.literal(""),z.enum(poseIds)]),
 voiceMode:z.enum(exclusiveVoiceModes),voiceId:z.union([z.literal(""),uuid]),libraryVoice:z.enum(["Rachel","Aria","Roger","Sarah","George","Daniel"]),
 location:z.enum(exclusiveLocations),locationDetail:z.string().trim().max(300),format:z.enum(["image","video","live"]),
 brief:z.string().trim().min(5).max(1000)
});
export type ExclusiveDraft=z.infer<typeof exclusiveDraftInput>;
export function exclusiveDraftModel(p:ExclusiveDraft){
 const model=exclusiveInfluencers.find(m=>m.slug===p.model);
 if(!model||model.age<18||model.status!=="provider_tested"||model.identityVersion!==p.version||!model.allowedFormats.some(f=>f===p.format))throw Error("identity_not_eligible");
 if(p.location==="custom_description"&&!p.locationDetail)throw Error("location_missing");
 if(p.location==="custom_reference"&&!uuid.safeParse(p.locationDetail).success)throw Error("location_reference_missing");
 if(p.format!=="image"&&["own_recording","own_voice_clone"].includes(p.voiceMode)&&!uuid.safeParse(p.voiceId).success)throw Error("voice_reference_missing");
 return model;
}
export function exclusiveDraftStages(p:ExclusiveDraft){
 const stages=p.format==="image"?["identity_reference","ad_image_generation","visual_identity_review","credit_settlement","private_delivery"]:p.format==="video"?["identity_reference","ad_image_generation","voice_render","video_generation","lip_sync","audiovisual_identity_review","credit_settlement","private_delivery"]:["identity_reference","voice_render","live_avatar_binding","live_session_acceptance","metering_acceptance"];
 const blockers=["commercial_identity_"+exclusiveCommercialIdentityStatus(p.model),"exclusive_provider_dispatch_not_connected","credit_tariff_not_accepted","real_customer_acceptance_missing"];
 if(p.format!=="image")blockers.push("voice_and_avatar_binding_not_accepted");
 return {stages,blockers,productionEnabled:false,spend:false,providerAttached:false} as const;
}
