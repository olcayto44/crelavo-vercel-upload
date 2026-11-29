import {createHash,randomUUID} from "node:crypto";
import type {SupabaseClient} from "@supabase/supabase-js";
import {z} from "zod";
import {centralVideoPrivateStore} from "./central-video-private-store";
import {readPrivateVideoDelivery,verifiedVideoPath} from "./central-video-delivery";
import {extractContinuityFrame} from "./video-continuity-frame";
import {assembleStoryboardMp4} from "./storyboard-mp4-assembly";
import {assertPoyoFfmpegAvailable} from "./poyo-ffmpeg-runtime";
const frameSchema=z.strictObject({id:z.string().uuid(),sha256:z.string().regex(/^[a-f0-9]{64}$/),sourceVideoHash:z.string().regex(/^[a-f0-9]{64}$/),bytes:z.number().int().min(32).max(2000000),width:z.literal(1920),height:z.literal(1080),path:z.string()});
const bucket="model-original-quarantine";
type SceneProof={status:"decoded_mp4";sha256:string;byteLength:number;durationSeconds:number;path:string;width:number;height:number;audioVerified:true;providerCredits:number};
function videoOnly(p:SceneProof){const {audioVerified,providerCredits,...v}=p;return v}
export async function storeStoryboardFrame(db:SupabaseClient,owner:string,job:string,p:SceneProof){
 const store=await centralVideoPrivateStore(db,50000000);
 if(p.providerCredits!==64||p.audioVerified!==true)throw Error("storyboard_frame_receipt");
 const bytes=await readPrivateVideoDelivery({owner,job,ordinal:0},videoOnly(p),store.read);
 const f=await extractContinuityFrame(bytes,assertPoyoFfmpegAvailable(),p.durationSeconds);
 const id=randomUUID(),path=owner+"/"+id+"/original",sha256=createHash("sha256").update(f.bytes).digest("hex");
 const proof=frameSchema.parse({id,path,sha256,sourceVideoHash:p.sha256,bytes:f.bytes.length,width:f.width,height:f.height});
 const b=await db.storage.getBucket(bucket);
 if(b.error||b.data?.public!==false)throw Error("storyboard_frame_storage");
 const st=db.storage.from(bucket),r=await st.upload(path,new Uint8Array(f.bytes),{contentType:"image/jpeg",upsert:false,cacheControl:"0"});
 if(r.error)throw Error("storyboard_frame_upload");
 const read=await st.download(path);
 if(read.error||!read.data||read.data.size!==proof.bytes||createHash("sha256").update(Buffer.from(await read.data.arrayBuffer())).digest("hex")!==sha256)throw Error("storyboard_frame_readback");
 return proof;
}
export async function readStoryboardFrame(db:SupabaseClient,owner:string,job:string){
 const rights=await db.rpc("central_storyboard_rights",{p_user:owner,p_job:job});
 if(rights.error||rights.data!==true)throw Error("storyboard_permission");
 const r=await db.from("central_storyboard_runs").select("proof,frame_id,scene_hash").eq("job_id",job).eq("user_id",owner).eq("ordinal",0).eq("state","ready").single();
 if(r.error||!r.data?.proof)throw Error("storyboard_predecessor_missing");
 const frame=frameSchema.parse(r.data.proof.frame);
 if(frame.id!==r.data.frame_id||frame.sourceVideoHash!==r.data.proof.sha256||frame.path!==owner+"/"+frame.id+"/original")throw Error("storyboard_frame_scope");
 const m=await db.from("model_media_assets").select("id,sha256,bytes,object_key,state").eq("id",frame.id).eq("user_id",owner).eq("model_id","storyboard-derived").single();
 if(m.error||m.data?.state!=="verified"||m.data.sha256!==frame.sha256||Number(m.data.bytes)!==frame.bytes||m.data.object_key!==frame.path)throw Error("storyboard_frame_record");
 const b=await db.storage.from(bucket).download(frame.path);
 if(b.error||!b.data||b.data.size!==frame.bytes||createHash("sha256").update(Buffer.from(await b.data.arrayBuffer())).digest("hex")!==frame.sha256)throw Error("storyboard_frame_integrity");
 return {frame,sceneHash:r.data.scene_hash};
}
export async function finalizeStoryboardFilm(db:SupabaseClient,owner:string,job:string){
 const j=await db.from("studio_stage_jobs").select("state,spent_credits,total_credits").eq("id",job).eq("user_id",owner).eq("tariff_version","central-poyo-storyboard-isolated-v1").single();
 if(j.error||j.data?.state!=="ready"||j.data.spent_credits!==388||j.data.total_credits!==388)throw Error("storyboard_film_not_ready");
 const store=await centralVideoPrivateStore(db,50000000);
 const existing=await db.from("central_storyboard_films").select("proof").eq("job_id",job).eq("user_id",owner).maybeSingle();
 if(existing.error)throw Error("film_lookup");
 if(existing.data){const {audioVerified,sceneCount,sceneHashes,...proof}=existing.data.proof;await readPrivateVideoDelivery({owner,job,ordinal:99},proof,store.read);return existing.data.proof;}
 const r=await db.from("central_storyboard_runs").select("ordinal,proof").eq("job_id",job).eq("user_id",owner).eq("state","ready").order("ordinal");
 if(r.error||r.data?.length!==2)throw Error("storyboard_scenes_missing");
 const scenes=[];
 for(const row of r.data){const {frame,audioVerified,providerCredits,...p}=row.proof;if(audioVerified!==true||providerCredits!==64)throw Error("scene_receipt");const bytes=await readPrivateVideoDelivery({owner,job,ordinal:row.ordinal},p,store.read);scenes.push({ordinal:row.ordinal,bytes,sha256:p.sha256,durationSeconds:4});}
 const film=await assembleStoryboardMp4(scenes,assertPoyoFfmpegAvailable(),{width:1920,height:1080},true);
 const path=verifiedVideoPath({owner,job,ordinal:99},film.proof.sha256);
 const {sceneCount,audioVerified,...p}=film.proof;const proof={...p,path};
 await store.put(path,film.bytes);await readPrivateVideoDelivery({owner,job,ordinal:99},proof,store.read);
 const saved=await db.rpc("central_storyboard_film_finish",{p_user:owner,p_job:job,p_proof:{...proof,sceneCount,audioVerified,sceneHashes:scenes.map(s=>s.sha256)}});
 if(saved.error||saved.data?.state!=="ready")throw Error("film_receipt");
 return saved.data.proof;
}
export async function signStoryboardFilm(db:SupabaseClient,owner:string,job:string,download:boolean){
 const r=await db.from("central_storyboard_films").select("proof").eq("job_id",job).eq("user_id",owner).single();
 if(r.error||!r.data?.proof)throw Error("film_not_ready");
 const {audioVerified,sceneCount,sceneHashes,...proof}=r.data.proof;
 const store=await centralVideoPrivateStore(db,50000000);
 await readPrivateVideoDelivery({owner,job,ordinal:99},proof,store.read);
 return store.sign(proof.path,download);
}
