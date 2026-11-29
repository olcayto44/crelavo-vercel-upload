import {createHash} from "node:crypto";
import {z} from "zod";
import {MAX_VIDEO_BYTES,readBoundedVideo,verifyMp4Bytes,verifyMp4Geometry} from "../verified-mp4.ts";
const identity=z.strictObject({owner:z.string().uuid(),job:z.string().uuid(),ordinal:z.number().int().min(0).max(99)});
export type VideoIdentity=z.infer<typeof identity>;
const proofSchema=z.strictObject({status:z.literal("decoded_mp4"),sha256:z.string().regex(/^[a-f0-9]{64}$/),byteLength:z.number().int().min(32).max(MAX_VIDEO_BYTES),durationSeconds:z.number().positive().max(600),path:z.string().max(220),width:z.number().int().positive().optional(),height:z.number().int().positive().optional()});
export type VideoDeliveryProof=z.infer<typeof proofSchema>;
export function verifiedVideoPath(raw:VideoIdentity,sha:string){const id=identity.parse(raw);if(!/^[a-f0-9]{64}$/.test(sha))throw Error("invalid_digest");return id.owner+"/"+id.job+"/"+id.ordinal+"/"+sha+".mp4";}
export function trustedProviderOutput(raw:string,allowedOrigins:readonly string[]){
 const u=new URL(raw);if(u.protocol!=="https:"||u.username||u.password||u.hash||u.port||!allowedOrigins.includes(u.origin))throw Error("untrusted_provider_media");
 return u.href;
}
type PrivateStore={put:(path:string,bytes:Buffer)=>Promise<void>;read:(path:string)=>Promise<Buffer>};
export async function preparePrivateVideoDelivery(id:VideoIdentity,providerUrl:string,allowedOrigins:readonly string[],ffmpeg:string,store:PrivateStore,transport:typeof fetch=fetch,expected?:{width:number;height:number;durationSeconds:number}){
 const url=trustedProviderOutput(providerUrl,allowedOrigins);
 const bytes=await readBoundedVideo(await transport(url,{method:"GET",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(30000)}));
 const result=await verifyMp4Bytes(bytes,ffmpeg);
 if(expected&&Math.abs(result.durationSeconds-expected.durationSeconds)>0.5)throw Error("video_duration_mismatch");
 const geometry=expected?await verifyMp4Geometry(bytes,ffmpeg,expected):{};
 const path=verifiedVideoPath(id,result.sha256);
 await store.put(path,bytes);
 const proof=proofSchema.parse({...result,...geometry,path});
 // Provider URL or storage upload success alone cannot authorize settlement.
 await readPrivateVideoDelivery(id,proof,store.read);
 return proof;
}
export async function readPrivateVideoDelivery(id:VideoIdentity,raw:unknown,read:PrivateStore["read"]){
 const proof=proofSchema.parse(raw);if(verifiedVideoPath(id,proof.sha256)!==proof.path)throw Error("artifact_owner_or_job_mismatch");
 const bytes=await read(proof.path);
 if(bytes.length!==proof.byteLength||bytes.length>MAX_VIDEO_BYTES||createHash("sha256").update(bytes).digest("hex")!==proof.sha256)throw Error("artifact_integrity_failed");
 return bytes;
}
