import {z} from "zod";
import {bearerTokenFromRequest} from "@/lib/supabase";
import {rateLimit} from "@/lib/security";
import {storyboardTestEnvironment,storyboardTestView,storyboardTestCreate,storyboardTestTick,storyboardTestFilm,storyboardSampleCreate} from "@/lib/studio-agent/storyboard-isolated-service";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=120;
const out=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private,no-store","X-Robots-Tag":"noindex,nofollow"}});
async function auth(req:Request){
 const e=storyboardTestEnvironment(),token=bearerTokenFromRequest(req);if(!e||!token)return null;
 const r=await e.e.db.auth.getUser(token),u=r.data.user;
 if(r.error||!u||u.id!==e.owner||u.is_anonymous||!(u.email_confirmed_at||u.confirmed_at))return null;
 return {e,owner:u.id};
}
const schema=z.discriminatedUnion("action",[
 z.strictObject({action:z.literal("create"),id:z.string().uuid(),hash:z.string().regex(/^[a-f0-9]{64}$/),confirm:z.literal(true),fictionalOnly:z.literal(true),approvedProviderMicroUSD:z.literal(640000),approvedTestCredits:z.literal(388)}),
 z.strictObject({action:z.literal("sample"),confirm:z.literal(true),approvedProviderMicroUSD:z.literal(640000),approvedTestCredits:z.literal(388)}),
 z.strictObject({action:z.literal("tick"),confirm:z.literal(true)}),
 z.strictObject({action:z.literal("poll")}),z.strictObject({action:z.literal("assemble")}),z.strictObject({action:z.literal("download")})
]);
export async function GET(req:Request){try{const a=await auth(req);if(!a)return out({ok:false,code:"isolated_storyboard_disabled"},403);return out({ok:true,view:await storyboardTestView(a.e,a.owner)})}catch{return out({ok:false,code:"test_state_unavailable"},503)}}
export async function POST(req:Request){
 if(req.headers.get("origin")!==new URL(req.url).origin)return out({ok:false},403);
 try{const a=await auth(req);if(!a)return out({ok:false,code:"isolated_storyboard_disabled"},403);
 if(!rateLimit({key:"storyboard-isolated:"+a.owner,limit:12,windowMs:60000}).allowed)return out({ok:false,code:"rate_limit"},429);
 const rd=req.body?.getReader();if(!rd)return out({ok:false},400);let n=0;const chunks:Uint8Array[]=[];
 try{for(;;){const r=await rd.read();if(r.done)break;n+=r.value.length;if(n>4096){await rd.cancel();return out({ok:false},413)}chunks.push(r.value)}}finally{rd.releaseLock()}
 const x=schema.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));if(!x.success)return out({ok:false},400);
 const v=x.data;
 if(v.action==="sample")return out({ok:true,view:await storyboardSampleCreate(a.e,a.owner)});
 if(v.action==="create")return out({ok:true,view:await storyboardTestCreate(a.e,a.owner,v.id,v.hash)});
 if(v.action==="assemble"||v.action==="download")return out({ok:true,...await storyboardTestFilm(a.e,a.owner,v.action)});
 return out({ok:true,view:await storyboardTestTick(a.e,a.owner,v.action==="poll")});
 }catch(e){const code=e instanceof Error?e.message:"";return out({ok:false,code:["isolated_test_shape","isolated_test_no_personal_media","storyboard_changed","insufficient_credits","single_test_already_created","storyboard_film_not_ready","film_not_ready"].includes(code)?code:"test_outcome_unconfirmed_check_status"},409)}
}
