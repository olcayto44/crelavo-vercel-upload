import {z} from "zod";
import {createHash} from "node:crypto";
import {compileLibraryScene,type LibraryProfile,type LibraryReference} from "./library-model-planning";
import {magiRatios} from "./poyo-magi-full-contract";
const scene=z.strictObject({id:z.string().uuid(),title:z.string().trim().min(1).max(120),prompt:z.string().trim().min(1).max(4000),duration:z.number().int().min(4).max(30),continuePrevious:z.boolean().default(false)});
export const LibraryStoryboard=z.strictObject({title:z.string().trim().min(1).max(120),aspect:z.enum(magiRatios),generateAudio:z.boolean(),seed:z.number().int().min(0).max(2147483647).optional(),budgetMicroUSD:z.number().int().min(320000).max(48000000),scenes:z.array(scene).min(2).max(20)});
export function compileLibraryStoryboard(owner:string,collectionId:string,raw:unknown,profiles:readonly LibraryProfile[],media:readonly LibraryReference[]){
 z.string().uuid().parse(owner);z.string().uuid().parse(collectionId);
 const s=LibraryStoryboard.parse(raw);
 if(new Set(s.scenes.map(x=>x.id)).size!==s.scenes.length||s.scenes[0].continuePrevious)throw Error("storyboard_order");
 if(s.scenes.reduce((n,x)=>n+Buffer.byteLength(x.prompt,"utf8")+Buffer.byteLength(x.title,"utf8"),0)>40000)throw Error("storyboard_text_limit");
 let offset=0,cost=0;
 const scenes=s.scenes.map((x,i)=>{
  const plan=compileLibraryScene(owner,{model:"magi-2",resolution:"1080p",prompt:x.prompt,duration:x.duration,aspect:s.aspect,generateAudio:s.generateAudio,...(s.seed===undefined?{}:{seed:s.seed})},profiles,media);
  if(x.continuePrevious&&plan.referenceCounts.images>=10)throw Error("storyboard_frame_capacity");
  const start=offset;offset+=x.duration;cost+=plan.providerMicroUSD;
  return {id:x.id,title:x.title,ordinal:i,startSeconds:start,endSeconds:offset,duration:x.duration,plan,dependsOn:x.continuePrevious?s.scenes[i-1].id:null,continuity:x.continuePrevious?"await_verified_previous_frame":"shared_profiles",state:"planned" as const};
 });
 if(cost>s.budgetMicroUSD)throw Error("storyboard_budget_exceeded");
 const hash=createHash("sha256").update(JSON.stringify({owner,collectionId,storyboard:s,plans:scenes.map(x=>({id:x.id,hash:x.plan.hash,dependsOn:x.dependsOn}))})).digest("hex");
 return {title:s.title,collectionId,model:"magi-2",hash,totalSeconds:offset,providerMicroUSD:cost,providerCredits:cost/5000,budgetMicroUSD:s.budgetMicroUSD,profileVersions:profiles.map(p=>({id:p.id,version:p.version})),scenes,dispatchEnabled:false as const,customerTariffApproved:false as const,continuityGuaranteed:false as const};
}
