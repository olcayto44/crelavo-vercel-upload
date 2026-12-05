import {verifyMp4Bytes} from "./verified-mp4.ts";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function verifyBusinessVideoArtifact(bytes:Buffer,ffmpeg:string,input:{owner:string;jobId:string;duration:number},minimumSeconds:4|5=5){
 if(!uuid.test(input.owner)||!uuid.test(input.jobId)||!Number.isInteger(input.duration)||input.duration<minimumSeconds||input.duration>30)throw Error("invalid_creative_artifact_identity");
 const proof=await verifyMp4Bytes(bytes,ffmpeg);
 if(Math.abs(proof.durationSeconds-input.duration)>0.5)throw Error("creative_video_duration_mismatch");
 // Content identity and duration evidence only. Resolution, audio, storage and paid settlement require separate verification.
 return {...proof,object:input.owner+"/"+input.jobId+"/"+proof.sha256+".mp4",privateStorageVerified:false as const,deliveryVerified:false as const};
}
