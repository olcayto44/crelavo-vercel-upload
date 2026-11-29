import {randomUUID} from "node:crypto";
import {z} from "zod";
import {poyoCanaryEnvironment,type PoyoEnv} from "./poyo-magi-canary-service";
import {compileLibraryStoryboard,LibraryStoryboard} from "./library-storyboard";
import {compileStoryboardContinuation} from "./storyboard-continuation";
import type {LibraryProfile,LibraryReference} from "./library-model-planning";
import {storyboardSubmit,storyboardPoll,type StoryboardRunnerDeps} from "./poyo-storyboard-runner";
import {storeStoryboardFrame,readStoryboardFrame,finalizeStoryboardFilm,signStoryboardFilm} from "./storyboard-private-delivery";
import {centralVideoPrivateStore} from "./central-video-private-store";
import {preparePoyoStoryboardDelivery} from "./poyo-magi-delivery";
import {assertPoyoFfmpegAvailable} from "./poyo-ffmpeg-runtime";
import {validateProductionSafety} from "../content-safety";
import {rejectSuspiciousText} from "../security";
const job="b84b8157-cc28-4e1d-8ee2-2b0a0129ad01";
const origin="https://bwzxdxqgrgbsvndinmrv.supabase.co";
const tariff="central-poyo-storyboard-isolated-v1";
export function storyboardTestEnvironment(){
 const e=poyoCanaryEnvironment();
 if(!e||process.env.VERCEL_GIT_COMMIT_REF!=="feat/crelavo-premium-v3-20261128"||process.env.STUDIO_POYO_STORYBOARD_TEST_MAX_MICRO_USD!=="640000")return null;
 return e;
}
// Explicit operator release required after provider support verifies the 429 incident.
// Existing task polling and private delivery remain available during the pause.
function storyboardSubmissionAllowed(){return process.env.STUDIO_POYO_STORYBOARD_SUBMISSION_RESUMED==="true"}
async function loadProfiles(e:PoyoEnv,owner:string,collectionId:string){
 const db=e.e.db;
 const links=await db.from("studio_library_collection_items").select("item_id,version").eq("collection_id",collectionId).eq("user_id",owner).order("ordinal");
 if(links.error||!links.data?.length)throw Error("collection_missing");
 const profiles:LibraryProfile[]=[];
 for(const link of links.data){
  const [i,v,m]=await Promise.all([db.from("studio_library_items").select("id,kind,name").eq("id",link.item_id).eq("user_id",owner).is("archived_at",null).single(),db.from("studio_library_versions").select("snapshot").eq("item_id",link.item_id).eq("user_id",owner).eq("version",link.version).single(),db.from("studio_library_media_links").select("media_id").eq("item_id",link.item_id).eq("user_id",owner).eq("version",link.version)]);
  if(i.error||v.error||m.error||!i.data||!v.data||m.data?.length)throw Error("isolated_test_no_personal_media");
  const x=v.data.snapshot;
  profiles.push({id:i.data.id,version:link.version,kind:i.data.kind,name:i.data.name,description:String(x.description??""),attributes:Object.fromEntries(Object.entries(x.attributes??{}).map(([k,val])=>[k,String(val)])),mediaIds:[]});
 }
 return profiles;
}
async function loadPlan(e:PoyoEnv,owner:string,id:string){
 if(owner!==e.owner)throw Error("owner_required");z.string().uuid().parse(id);
 const db=e.e.db,f=await db.from("studio_storyboards").select("id,collection_id,draft,plan_hash,profile_versions").eq("id",id).eq("user_id",owner).single();
 if(f.error||!f.data)throw Error("storyboard_missing");
 const raw=LibraryStoryboard.parse(f.data.draft);
 if(raw.scenes.length!==2||raw.scenes.some(s=>s.duration!==4)||!raw.scenes[1].continuePrevious||raw.aspect!=="16:9"||!raw.generateAudio||raw.budgetMicroUSD!==640000)throw Error("isolated_test_shape");
 const profiles=await loadProfiles(e,owner,f.data.collection_id);
 const story=compileLibraryStoryboard(owner,f.data.collection_id,raw,profiles,[]);
 if(story.hash!==f.data.plan_hash||story.providerMicroUSD!==640000)throw Error("storyboard_changed");
 const texts=[story.title,...story.scenes.map(s=>s.plan.draft.prompt)];
 if(!validateProductionSafety(texts).ok||!rejectSuspiciousText(texts).ok)throw Error("storyboard_safety");
 return {id,raw,story,profiles,collectionId:f.data.collection_id};
}
export async function storyboardTestView(e:PoyoEnv,owner:string){
 if(owner!==e.owner)throw Error("owner_required");
 const db=e.e.db;
 const [j,link,r,w,film]=await Promise.all([db.from("studio_stage_jobs").select("state,spent_credits,total_credits").eq("id",job).eq("user_id",owner).eq("tariff_version",tariff).maybeSingle(),db.from("central_storyboard_jobs").select("storyboard_id").eq("job_id",job).eq("user_id",owner).maybeSingle(),db.from("central_storyboard_runs").select("ordinal,state,task_id,frame_id").eq("job_id",job).eq("user_id",owner).order("ordinal"),db.from("credit_balances").select("balance,reserved").eq("user_id",owner).single(),db.from("central_storyboard_films").select("job_id").eq("job_id",job).eq("user_id",owner).maybeSingle()]);
 if([j,link,r,w,film].some(x=>x.error)||!w.data||Boolean(j.data)!==Boolean(link.data))throw Error("test_state_unavailable");
 return {job:j.data?{...j.data,storyboardId:link.data!.storyboard_id,runs:(r.data??[]).map(x=>({ordinal:x.ordinal,state:x.state,taskRecorded:!!x.task_id,frameReady:!!x.frame_id})),filmReady:!!film.data}:null,available:Math.max(0,w.data.balance-w.data.reserved),providerCredits:128,providerMicroUSD:640000,testCredits:388,submissionPaused:!storyboardSubmissionAllowed()};
}
export async function storyboardTestCreate(e:PoyoEnv,owner:string,id:string,hash:string){
 const p=await loadPlan(e,owner,id);if(p.story.hash!==hash)throw Error("storyboard_changed");
 const view=await storyboardTestView(e,owner);if(view.job)throw Error("single_test_already_created");if(view.available<388)throw Error("insufficient_credits");
 assertPoyoFfmpegAvailable();await centralVideoPrivateStore(e.e.db,50000000);
 const r=await e.e.db.rpc("central_storyboard_create",{p_user:owner,p_storyboard:id,p_job:job,p_hash:hash});if(r.error)throw Error("test_create");
 return storyboardTestView(e,owner);
}
export async function storyboardTestTick(e:PoyoEnv,owner:string,pollOnly:boolean){
 const view=await storyboardTestView(e,owner);if(!view.job)throw Error("test_missing");
 if(!pollOnly&&!storyboardSubmissionAllowed())return view;
 const db=e.e.db,p=await loadPlan(e,owner,view.job.storyboardId),ffmpeg=assertPoyoFfmpegAvailable(),store=await centralVideoPrivateStore(db,50000000);
 const d:StoryboardRunnerDeps={key:e.key,origin,enabled:()=>!!storyboardTestEnvironment(),rpc:async(name,args)=>{const r=await db.rpc(name,args);return {data:r.data,error:r.error}},prepare:async(u,j,ordinal,sceneHash)=>{
  const s=p.story.scenes[ordinal];if(u!==owner||j!==job||!s||s.plan.hash!==sceneHash)throw Error("scene_changed");
  if(ordinal===0)return {draft:s.plan.draft,assets:[],sceneHash};
  const r=await db.from("central_storyboard_runs").select("proof").eq("job_id",job).eq("user_id",owner).eq("ordinal",0).eq("state","ready").single();
  if(r.error||!r.data?.proof)throw Error("previous_delivery");
  const {frame,sceneHash:previousHash}=await readStoryboardFrame(db,owner,job);
  const ref:LibraryReference={id:frame.id,owner,kind:"image",mime:"image/jpeg",bytes:frame.bytes,sha256:frame.sha256,durationMs:null,status:"verified",identityKind:"original_or_licensed",faceAllowed:false,voiceAllowed:false};
  const continuation=compileStoryboardContinuation(owner,p.id,p.story.hash,p.collectionId,p.raw,ordinal,p.profiles,[],{owner,storyboardId:p.id,sceneId:p.story.scenes[0].id,ordinal:0,planHash:previousHash,videoHash:r.data.proof.sha256,frameId:frame.id,frameHash:frame.sha256,frameSourceVideoHash:frame.sourceVideoHash,state:"verified_delivery"},ref);
  const url=await db.storage.from("model-original-quarantine").createSignedUrl(frame.path,3600);
  if(url.error||!url.data?.signedUrl)throw Error("frame_sign");
  return {draft:continuation.plan.draft,assets:[{id:frame.id,owner,kind:"image",mime:"image/jpeg",url:url.data.signedUrl}],sceneHash};
 },authorize:async(u,j,n,t,h)=>{const r=await db.rpc("central_storyboard_authorize",{p_user:u,p_job:j,p_ordinal:n,p_token:t,p_scene_hash:h});return !r.error&&r.data===true},deliver:(id,url,expected)=>preparePoyoStoryboardDelivery(id,url,e.origins,ffmpeg,store,expected),storeFrame:(u,j,proof)=>storeStoryboardFrame(db,u,j,proof)};
 if(view.job.state==="running")await storyboardPoll(owner,job,d);
 else if(!pollOnly&&storyboardSubmissionAllowed()&&["queued","paused_credits"].includes(view.job.state))await storyboardSubmit(owner,job,p.story.hash,{...d,enabled:()=>!!storyboardTestEnvironment()&&storyboardSubmissionAllowed()});
 return storyboardTestView(e,owner);
}
export async function storyboardTestFilm(e:PoyoEnv,owner:string,action:"assemble"|"download"){
 if(owner!==e.owner)throw Error("owner_required");
 if(action==="assemble"){await finalizeStoryboardFilm(e.e.db,owner,job);return {view:await storyboardTestView(e,owner)}}
 return {url:await signStoryboardFilm(e.e.db,owner,job,true)};
}

export async function storyboardSampleCreate(e:PoyoEnv,owner:string){
 const v=await storyboardTestView(e,owner);
 if(v.job)throw Error("single_test_already_created");
 if(v.available<388)throw Error("insufficient_credits");
 // Synthetic original character only; no uploaded real-person material or audio.
 const db=e.e.db,c=await db.rpc("studio_library_template_create",{p_user:owner,p_template:"short_film",p_project:null,p_test_job:null});
 if(c.error||typeof c.data!=="string")throw Error("sample_collection");
 const profiles=await loadProfiles(e,owner,c.data),raw={title:"Original fictional character continuity test",aspect:"16:9",generateAudio:true,budgetMicroUSD:640000,seed:1432,scenes:[
 {id:randomUUID(),title:"Character introduction",prompt:"Original fictional adult animated robot character, cobalt-blue round head with two glowing amber eyes, white ceramic body, yellow scarf. Medium shot in a warm minimalist studio, soft light. In a calm friendly low synthetic male voice, the robot says: Hello, I am Nova. Gentle ambient room tone. Do not add text or logos.",duration:4,continuePrevious:false},
 {id:randomUUID(),title:"Character continuation",prompt:"The same original fictional animated robot Nova, preserve cobalt-blue round head, amber eyes, white ceramic body and yellow scarf, same warm studio and calm friendly low synthetic male voice. The robot waves slowly and says: Welcome to my studio. Gentle ambient room tone. No text or logos.",duration:4,continuePrevious:true}]};
 const story=compileLibraryStoryboard(owner,c.data,raw,profiles,[]);
 const saved=await db.rpc("studio_storyboard_save",{p_user:owner,p_collection:c.data,p_hash:story.hash,p_draft:LibraryStoryboard.parse(raw),p_profiles:story.profileVersions,p_scenes:story.scenes.map(s=>({id:s.id,title:s.title,ordinal:s.ordinal,duration:s.duration,hash:s.plan.hash,dependsOn:s.dependsOn}))});
 if(saved.error||typeof saved.data!=="string")throw Error("sample_save");
 return storyboardTestCreate(e,owner,saved.data,story.hash);
}
