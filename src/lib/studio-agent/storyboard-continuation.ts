import {createHash} from "node:crypto";
import {z} from "zod";
import {compileLibraryStoryboard,LibraryStoryboard} from "./library-storyboard";
import {compileLibraryScene,type LibraryProfile,type LibraryReference} from "./library-model-planning";
const uuid=z.string().uuid(),hash=z.string().regex(/^[a-f0-9]{64}$/);
const predecessor=z.strictObject({owner:uuid,storyboardId:uuid,sceneId:uuid,ordinal:z.number().int().min(0).max(19),planHash:hash,videoHash:hash,frameId:uuid,frameHash:hash,frameSourceVideoHash:hash,state:z.literal("verified_delivery")});
type Story=ReturnType<typeof compileLibraryStoryboard>;
// Server-only planning boundary. A future worker must obtain the receipt from its
// own settled scene journal and verify the derived frame bytes before invoking it.
// No automatic permission grant, no provider request, no credit mutation.
export function compileStoryboardContinuation(owner:string,storyboardId:string,expectedHash:string,collectionId:string,raw:unknown,ordinal:number,profiles:readonly LibraryProfile[],refs:readonly LibraryReference[],receiptRaw:unknown,frame:LibraryReference){
 uuid.parse(storyboardId);hash.parse(expectedHash);
 const story:Story=compileLibraryStoryboard(owner,collectionId,raw,profiles,refs);
 if(story.hash!==expectedHash)throw Error("storyboard_plan_changed");
 const draft=LibraryStoryboard.parse(raw),next=story.scenes[ordinal],prev=story.scenes[ordinal-1];
 if(!Number.isInteger(ordinal)||!next||!prev||next.dependsOn!==prev.id)throw Error("continuation_dependency");
 const receipt=predecessor.parse(receiptRaw);
 if(receipt.owner!==owner||receipt.storyboardId!==storyboardId||receipt.sceneId!==prev.id||receipt.ordinal!==ordinal-1||receipt.planHash!==prev.plan.hash||receipt.frameSourceVideoHash!==receipt.videoHash)throw Error("continuation_receipt_scope");
 if(frame.owner!==owner||frame.id!==receipt.frameId||frame.sha256!==receipt.frameHash||frame.kind!=="image"||frame.mime!=="image/jpeg"||frame.status!=="verified"||refs.some(r=>r.id===frame.id))throw Error("continuation_frame_unverified");
 // Keep all original references in their original order; append the derived
 // frame to the last profile instead of dropping a character/voice reference.
 const updated=profiles.map((p,i)=>i===profiles.length-1?{...p,mediaIds:[...p.mediaIds,frame.id]}:p);
 const position=next.plan.referenceCounts.images+1;
 const scene=draft.scenes[ordinal],prompt=scene.prompt+"\nMaintain visual continuity from previous scene ending image @Image"+position+".";
 const plan=compileLibraryScene(owner,{model:"magi-2",resolution:"1080p",prompt,duration:scene.duration,aspect:draft.aspect,generateAudio:draft.generateAudio,...(draft.seed===undefined?{}:{seed:draft.seed})},updated,[...refs,frame]);
 if(plan.draft.mode!=="references"||plan.draft.images.at(-1)!==frame.id||plan.providerMicroUSD!==next.plan.providerMicroUSD)throw Error("continuation_plan_mismatch");
 const handoffHash=createHash("sha256").update(JSON.stringify({owner,storyboardId,expectedHash,ordinal,receipt,planHash:plan.hash})).digest("hex");
 return {plan,handoffHash,previousScene:prev.id,sceneId:next.id,framePosition:position,dispatchEnabled:false as const};
}
