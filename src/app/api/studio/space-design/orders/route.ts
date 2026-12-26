import {NextRequest,NextResponse} from "next/server";
import {createHash} from "node:crypto";
import {supabaseAdmin,bearerTokenFromRequest} from "@/lib/supabase";
import {z} from "zod";
import {isSpaceSelection} from "@/lib/space-design-options";
const base=z.object({jobId:z.string().uuid(),viewId:z.string().uuid(),referenceJobId:z.string().uuid(),tier:z.enum(["economy","standard","luxury","ultra"]),approvedCredits:z.number().int().positive().max(2147483647)});
const schema=z.discriminatedUnion("action",[base.omit({referenceJobId:true}).extend({action:z.literal("generate"),options:z.object({property:z.string().max(80),room:z.string().max(80),style:z.string().max(80),keep:z.string().max(300),replace:z.string().max(300),brandColors:z.string().regex(/^(#[0-9a-f]{6}(,#[0-9a-f]{6}){0,4})?$/i)}).strict()}).strict(),base.extend({action:z.enum(["hd","2k","4k"])}).strict(),base.extend({action:z.literal("presentation"),options:z.object({brandName:z.string().trim().max(100),logoId:z.string().regex(/^[a-f0-9]{64}$/).optional(),sourceJobIds:z.array(z.string().uuid()).min(1).max(24),language:z.enum(["en","tr","de","fr","es","ar","zh"])}).strict()}).strict(),base.extend({action:z.literal("transition"),options:z.object({direction:z.enum(["left","right"])}).strict()}).strict(),base.extend({action:z.literal("animation"),options:z.object({duration:z.union([z.literal(5),z.literal(10),z.literal(15)])}).strict()}).strict()]);
export async function POST(req:NextRequest){
 const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
 if(req.headers.get("origin")!==req.nextUrl.origin)return reply({error:"origin_denied"},403);
 const token=bearerTokenFromRequest(req);
 if(!token)return reply({error:"unauthorized"},401);
 const db=supabaseAdmin(),auth=await db.auth.getUser(token),user=auth.data.user;
 if(auth.error||!user?.email_confirmed_at)return reply({error:"unauthorized"},401);
 if(process.env.SPACE_DESIGN_COMMERCIAL_ENABLED!=="true")return reply({error:"production_disabled"},503);
 const length=Number(req.headers.get("content-length"));
 if(!Number.isInteger(length)||length<1||length>4096)return reply({error:"invalid_length"},413);
 let parsed;try{parsed=schema.safeParse(JSON.parse(await req.text()));}catch{return reply({error:"invalid_request"},400);}
 if(!parsed.success)return reply({error:"invalid_request"},400);
 const p=parsed.data;
 if(p.action==="generate"){
 if(process.env.SPACE_DESIGN_GENERATE_ENABLED!=="true")return reply({error:"generation_disabled"},503);
 if(!isSpaceSelection(p.options.property,p.options.room,p.options.style))return reply({error:"invalid_selection"},400);
 const hash=createHash("sha256").update(JSON.stringify([user.id,p.jobId,p.viewId,p.tier,p.action,p.approvedCredits,p.options])).digest("hex");
 const {data,error}=await db.rpc("space_design_reserve_generation",{p_user:user.id,p_job:p.jobId,p_hash:hash,p_view:p.viewId,p_tier:p.tier,p_approved_credits:p.approvedCredits,p_options:p.options});
 if(error)return reply({error:"reservation_unconfirmed"},409);
 return reply({jobId:p.jobId,state:data?.state,credits:data?.credits},202);
 }
 if(p.action==="presentation"&&p.options.logoId){const f=await db.storage.from("studio-final-private").download("space-design-logo/"+user.id+"/"+p.options.logoId);if(f.error||!f.data||f.data.size>2000000||createHash("sha256").update(Buffer.from(await f.data.arrayBuffer())).digest("hex")!==p.options.logoId)return reply({error:"invalid_logo"},400);}
 if(p.action==="presentation"&&(new Set(p.options.sourceJobIds).size!==p.options.sourceJobIds.length||!p.options.sourceJobIds.includes(p.referenceJobId)))return reply({error:"invalid_pages"},400);
 if(p.action==="animation")return reply({error:"animation_pricing_not_verified"},503);
 const hash=createHash("sha256").update(JSON.stringify([user.id,p.jobId,p.viewId,p.referenceJobId,p.tier,p.action,p.approvedCredits,"options" in p?p.options:null])).digest("hex");
 const args={p_user:user.id,p_job:p.jobId,p_hash:hash,p_product:p.action,p_view:p.viewId,p_tier:p.tier,p_reference:p.referenceJobId,p_approved_credits:p.approvedCredits};
 const {data,error}= "options" in p?await db.rpc("space_design_reserve_media_export",{...args,p_options:p.options}):await db.rpc("space_design_reserve_approved_export",args);
 if(error)return reply({error:"reservation_unconfirmed"},409);
 return reply({jobId:p.jobId,state:data?.state,credits:data?.credits},202);
}
// PDF and fixed curtain exports accept only validated options. Logo and animation remain gated.
// RPC must atomically compare approved price and reserve; no client-supplied price is trusted.
