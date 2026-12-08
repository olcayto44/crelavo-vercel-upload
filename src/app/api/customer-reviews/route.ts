import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {getExpectedAdminEmail} from "@/lib/admin-session";
import {rateLimit,rateLimitResponse} from "@/lib/security";
import {z} from "zod";
export const runtime="nodejs",dynamic="force-dynamic";
const reply=(x:unknown,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"private,no-store","X-Robots-Tag":"noindex,nofollow"}});
const input=z.strictObject({kind:z.enum(["render","edit"]),source:z.string().uuid(),rating:z.number().int().min(1).max(5),author:z.string().trim().min(2).max(60).regex(/^[^<>@\r\n\u0000]+$/),text:z.string().trim().max(1000),consent:z.literal(true)});
async function session(req:Request){
 const token=bearerTokenFromRequest(req);if(!token)return null;
 const db=supabaseAdmin(),a=await db.auth.getUser(token),u=a.data.user;
 if(a.error||!u?.email_confirmed_at||!u.email||u.email.toLowerCase()===getExpectedAdminEmail()||u.app_metadata?.crelavo_fixture||u.app_metadata?.role==="admin")return null;
 return {db,u};
}
export async function GET(req:Request){
 try{const s=await session(req);if(!s)return reply({ok:false},401);
 const l=rateLimit({key:"reviews-read:"+s.u.id,limit:30,windowMs:60000});if(!l.allowed)return rateLimitResponse(l.resetAt);
 const [e,r]=await Promise.all([s.db.rpc("studio_review_eligible",{p_user:s.u.id}),s.db.from("studio_customer_reviews").select("id,status,rating").eq("user_id",s.u.id).maybeSingle()]);
 if(e.error||r.error)return reply({ok:false},503);
 return reply({ok:true,eligible:e.data||[],review:r.data});
 }catch{return reply({ok:false},503);}
}
export async function POST(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({ok:false},403);
 try{const s=await session(req);if(!s)return reply({ok:false},401);
 const l=rateLimit({key:"reviews-write:"+s.u.id,limit:5,windowMs:60000});if(!l.allowed)return rateLimitResponse(l.resetAt);
 const reader=req.body?.getReader();if(!reader)return reply({ok:false},400);
 const parts:Uint8Array[]=[];let size=0;try{for(;;){const r=await reader.read();if(r.done)break;size+=r.value.byteLength;if(size>8192){await reader.cancel();return reply({ok:false},413)}parts.push(r.value)}}finally{reader.releaseLock()}
 let raw:unknown;try{raw=JSON.parse(Buffer.concat(parts).toString("utf8"))}catch{return reply({ok:false},400)}
 const v=input.safeParse(raw);if(!v.success)return reply({ok:false},400);
 const x=v.data,r=await s.db.rpc("studio_review_submit",{p_user:s.u.id,p_kind:x.kind,p_source:x.source,p_rating:x.rating,p_author:x.author,p_text:x.text});
 if(r.error)return reply({ok:false},503);
 return reply({ok:r.data==="pending",state:r.data},r.data==="pending"?201:409);
 }catch{return reply({ok:false},503)}
}
export async function DELETE(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({ok:false},403);
 try{const s=await session(req);if(!s)return reply({ok:false},401);
 const r=await s.db.from("studio_customer_reviews").update({status:"withdrawn"}).eq("user_id",s.u.id).neq("status","withdrawn").select("id");
 if(r.error)return reply({ok:false},503);return reply({ok:true});
 }catch{return reply({ok:false},503)}
}
