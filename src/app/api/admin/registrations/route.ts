import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {noStoreJson} from "@/lib/security";
import {registrationReport} from "@/lib/admin-registration-report";
import type {User} from "@supabase/supabase-js";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export async function GET(request:Request){
 const access=await requireAdminPermission(request,["owner","users"]);if(!access.ok)return access.response;
 const params=new URL(request.url).searchParams,d=params.get("days")??"1",p=Number(params.get("page")??"1");
 if(!["1","7","30"].includes(d)||!Number.isSafeInteger(p)||p<1||p>2000)return noStoreJson({error:"Geçersiz rapor aralığı."},{status:400});
 try{
 const db=supabaseAdmin(),accounts:User[]=[];let complete=false;
 // Never report a partial listing as the total count.
 for(let i=1;i<=100;i++){const r=await db.auth.admin.listUsers({page:i,perPage:500});if(r.error||!Array.isArray(r.data?.users))throw Error("auth_read");accounts.push(...r.data.users);if(r.data.users.length<500){complete=true;break}}
 if(!complete||new Set(accounts.map(a=>a.id)).size!==accounts.length)throw Error("incomplete_accounts");
 const profiles:{id:string;role:string|null;full_name:string|null}[]=[];
 for(let i=0;i<accounts.length;i+=250){const r=await db.from("profiles").select("id,role,full_name").in("id",accounts.slice(i,i+250).map(a=>a.id));if(r.error||!r.data)throw Error("profile_read");profiles.push(...r.data)}
 const admins=[process.env.ADMIN_EMAIL??"",...(process.env.ADMIN_EMAILS??"").split(",")];
 return noStoreJson(registrationReport(accounts,profiles,admins,Number(d) as 1|7|30,new Date(),p));
 }catch{return noStoreJson({error:"Kayıt raporu alınamadı; bu sıfır kayıt anlamına gelmez."},{status:503})}
}
