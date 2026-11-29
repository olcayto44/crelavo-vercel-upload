import {z} from "zod";
export const planFields=["title","goal","character","visualStyle","voice","scenes","references","format"] as const;
export type PlanField=typeof planFields[number];
export const projectPlanSchema=z.strictObject({
 title:z.string().max(100).optional(),goal:z.string().max(280).optional(),
 character:z.string().max(400).optional(),visualStyle:z.string().max(220).optional(),
 voice:z.string().max(180).optional(),scenes:z.string().max(450).optional(),
 references:z.string().max(180).optional(),format:z.string().max(100).optional()
});
export type ProjectPlan=z.infer<typeof projectPlanSchema>;
export const emptyProjectPlan=():ProjectPlan=>({});
export function mergePlan(current:ProjectPlan,proposal:ProjectPlan):ProjectPlan{
 const next={...projectPlanSchema.parse(current)};
 for(const key of planFields){const value=proposal[key];if(typeof value==="string"&&value.trim())next[key]=value.trim();}
 return projectPlanSchema.parse(next);
}
export function planToBrief(plan:ProjectPlan){return planFields.flatMap(key=>plan[key]?.trim()?[key+": "+plan[key]!.trim()]:[]).join("\n");}
export function readProjectReply(raw:string){
 const parsed=z.object({reply:z.string().trim().min(1).max(4000),proposal:z.unknown().optional()}).safeParse(JSON.parse(raw));
 if(!parsed.success)throw Error("invalid_plan_reply");
 const proposal=projectPlanSchema.safeParse(parsed.data.proposal??{});
 return {reply:parsed.data.reply,proposal:proposal.success?proposal.data:{}};
}
