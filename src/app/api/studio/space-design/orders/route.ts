import {NextRequest,NextResponse} from "next/server";
import {createHash} from "node:crypto";
import {supabaseAdmin,bearerTokenFromRequest} from "@/lib/supabase";
import {z} from "zod";
const schema=z.object({jobId:z.string().uuid(),viewId:z.string().uuid(),referenceJobId:z.string().uuid(),tier:z.enum(["economy","standard","luxury","ultra"]),action:z.enum(["hd","2k","4k"]),approvedCredits:z.number().int().positive().max(2147483647)}).strict();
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
 const hash=createHash("sha256").update(JSON.stringify([user.id,p.jobId,p.viewId,p.referenceJobId,p.tier,p.action,p.approvedCredits])).digest("hex");
 const {data,error}=await db.rpc("space_design_reserve_approved_export",{p_user:user.id,p_job:p.jobId,p_hash:hash,p_product:p.action,p_view:p.viewId,p_tier:p.tier,p_reference:p.referenceJobId,p_approved_credits:p.approvedCredits});
 if(error)return reply({error:"reservation_unconfirmed"},409);
 return reply({jobId:p.jobId,state:data?.state,credits:data?.credits},202);
}
// Only fixed image exports are accepted here. Other actions require immutable options and cost caps.
// RPC must atomically compare approved price and reserve; no client-supplied price is trusted.
