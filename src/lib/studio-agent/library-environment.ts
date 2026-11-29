import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {poyoCanaryEnvironment} from "./poyo-magi-canary-service";
export function libraryEnvironment(){
 const test=poyoCanaryEnvironment();
 if(test)return {db:test.e.db,owner:test.owner,scope:"isolated" as const,job:test.job};
 // Production stays off until database migrations, user acceptance and permission review are validated.
 if(process.env.VERCEL_ENV==="production"&&process.env.CRELAVO_ASSET_LIBRARY_ENABLED==="true"&&process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")==="https://yahegfagwxvixjnybkaw.supabase.co")return {db:supabaseAdmin(),owner:null,scope:"production" as const,job:null};
 return null;
}
export async function libraryAuth(req:Request){
 const env=libraryEnvironment(),token=bearerTokenFromRequest(req);
 if(!env||!token)return null;
 const r=await env.db.auth.getUser(token),u=r.data.user;
 if(r.error||!u||u.is_anonymous||!(u.email_confirmed_at||u.confirmed_at)||env.owner&&u.id!==env.owner)return null;
 return {...env,user:u.id};
}
