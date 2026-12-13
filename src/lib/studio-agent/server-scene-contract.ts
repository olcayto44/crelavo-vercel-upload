import {z} from "zod";
export const sceneCredits={magi:600,wan:200,runway:1200} as const;
export const sceneInput=z.strictObject({index:z.number().int().min(1).max(30),model:z.enum(["magi","wan","runway"]),prompt:z.string().trim().min(1).max(1500),aspect:z.enum(["16:9","9:16","1:1"])});
const validScene=(s:z.infer<typeof sceneInput>)=>s.model==="magi"||(s.aspect==="16:9"&&s.prompt.length<=1000);
export const scenePlan=z.array(sceneInput).min(1).max(30).refine(rows=>rows.every((s,i)=>validScene(s)&&(i===0||s.index===rows[i-1].index+1)));
const storedScene=sceneInput.extend({jobId:z.string().uuid()});
export const storedPlan=z.array(storedScene).min(1).max(30).refine(rows=>rows.every((s,i)=>validScene(s)&&(i===0||s.index===rows[i-1].index+1))&&new Set(rows.map(s=>s.jobId)).size===rows.length);
export type Scene=z.infer<typeof storedScene>;
export const capFor=(rows:ReadonlyArray<z.infer<typeof sceneInput>>)=>rows.reduce((n,s)=>n+sceneCredits[s.model],0);
export const batchAction=z.discriminatedUnion("action",[z.strictObject({action:z.literal("start"),id:z.string().uuid(),scenes:scenePlan,capCredits:z.number().int().min(200).max(36000),assemble:z.boolean().optional(),confirmHold:z.literal(true)}),z.strictObject({action:z.literal("stop"),id:z.string().uuid(),confirmStop:z.literal(true)})]);
export function observeScene(state:string|null,credits:number|null,expected:number,attempt:string|null){
 if(credits!==expected||["failed_review","failed","refunded","cancelled","reconcile_required"].includes(attempt??""))return "review" as const;
 if(state==="settled")return "settled" as const;
 if(["reserved","claimed","submitted","processing","running","queued"].includes(state??""))return "waiting" as const;
 return "review" as const;
}
