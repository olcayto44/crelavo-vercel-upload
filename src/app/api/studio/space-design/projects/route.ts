import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
export const runtime="nodejs",dynamic="force-dynamic";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private,no-store"}});
async function session(req:Request){
 const token=bearerTokenFromRequest(req);if(!token)return null;
 const db=supabaseAdmin(),{data,error}=await db.auth.getUser(token);
 if(error||!data.user?.email_confirmed_at)return null;
 return {db,userId:data.user.id};
}
export async function GET(req:Request){
 const s=await session(req);if(!s)return reply({error:"verified_user_required"},401);
 const id=new URL(req.url).searchParams.get("id");
 if(!id){
 const {data,error}=await s.db.from("space_design_projects").select("id,title,created_at,updated_at").eq("user_id",s.userId).order("updated_at",{ascending:false}).limit(100);
 return error?reply({error:"projects_unavailable"},503):reply({projects:data});
 }
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return reply({error:"invalid_project"},400);
 const {data:project,error}=await s.db.from("space_design_projects").select("id,title,created_at,updated_at").eq("id",id).eq("user_id",s.userId).maybeSingle();
 if(error)return reply({error:"projects_unavailable"},503);
 if(!project)return reply({error:"not_found"},404);
 const {data:views,error:ve}=await s.db.from("space_design_views").select("id,label,created_at").eq("project_id",id).eq("user_id",s.userId).order("created_at").limit(100);
 if(ve)return reply({error:"views_unavailable"},503);
 const ids=(views||[]).map(v=>v.id);
 const outputs=ids.length?await s.db.from("space_design_project_outputs").select("job_id,view_id,tier").eq("user_id",s.userId).in("view_id",ids).limit(500):{data:[],error:null};
 if(outputs.error)return reply({error:"history_unavailable"},503);
 const jobIds=(outputs.data||[]).map(o=>o.job_id);
 const jobs=jobIds.length?await s.db.from("space_design_jobs").select("id,action,state,quality_approved").eq("user_id",s.userId).in("id",jobIds):{data:[],error:null};
 if(jobs.error)return reply({error:"history_unavailable"},503);
 const byId=new Map((jobs.data||[]).map(j=>[j.id,j]));
 return reply({project,views,outputs:(outputs.data||[]).flatMap(o=>{const j=byId.get(o.job_id);return j?.state==="captured"&&j.quality_approved?[{...o,action:j.action}]:[];})});
}
export async function POST(req:Request){
 const s=await session(req);if(!s)return reply({error:"verified_user_required"},401);
 if(req.headers.get("origin")!==new URL(req.url).origin)return reply({error:"invalid_origin"},403);
 const length=Number(req.headers.get("content-length"));if(!Number.isSafeInteger(length)||length<1||length>2048)return reply({error:"invalid_body"},413);
 let body;try{body=await req.json()}catch{return reply({error:"invalid_body"},400)}
 const title=typeof body?.title==="string"?body.title.trim():"";
 if(!title||title.length>120||/[\u0000-\u001f\u007f]/.test(title))return reply({error:"invalid_title"},400);
 const {data,error}=await s.db.rpc("space_design_create_project",{p_user:s.userId,p_title:title});
 return error?reply({error:"project_creation_unavailable"},503):reply({project:data},201);
}
