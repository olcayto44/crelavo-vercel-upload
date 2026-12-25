import "server-only";
import {randomUUID} from "node:crypto";
import {supabaseAdmin} from "@/lib/supabase";
import {processSpaceJob} from "./space-design-worker.server";
import type {SpacePaidAction} from "./space-design-billing";
type Job={userId:string;jobId:string;requestHash:string;leaseToken:string;action:SpacePaidAction};
type Producer= (job:Job)=>ReturnType<Parameters<typeof processSpaceJob>[1]>;
export async function consumeSpaceQueueOnce(producers:Partial<Record<SpacePaidAction,Producer>>){
 if(process.env.SPACE_DESIGN_WORKER_ENABLED!=="true")return {state:"disabled"} as const;
 const db=supabaseAdmin(),token=randomUUID();
 const actions=Object.keys(producers).filter(action=>action!=="animation"&&typeof producers[action as SpacePaidAction]==="function");
 if(!actions.length)return {state:"idle"} as const;
 const {data,error}=await db.rpc("space_design_lease_supported",{p_token:token,p_actions:actions});
 if(error)throw Error("queue_lease_failed");
 if(!data)return {state:"idle"} as const;
 const job=data as Job;
 if(job.leaseToken!==token||!/^[a-f0-9]{64}$/.test(job.requestHash))throw Error("invalid_lease");
 const producer=Object.prototype.hasOwnProperty.call(producers,job.action)?producers[job.action]:undefined;
 if(!producer)throw Error("unsupported_leased_action");
 return processSpaceJob(job,()=>producer(job));
}
// Runtime adapter must supply trusted producers and bounded polling.
// No provider is dispatched by default; claimed failures require reconciliation.
