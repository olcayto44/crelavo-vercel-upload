import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
// Legacy direct provider endpoints have no persisted owner or reservation binding.
// They remain non-dispatching until routed through the central approval/ledger.
async function denied(request:Request,status:number,code:string){
 const json=(message:string,s:number,c:string)=>Response.json({error:message,code:c,dispatchEnabled:false,chargedCredits:0},{status:s,headers:{"Cache-Control":"no-store"}});
 try{const token=bearerTokenFromRequest(request);if(!token)return json("Authentication required.",401,"sign_in");
 const auth=await supabaseAdmin().auth.getUser(token);if(auth.error||!auth.data.user)return json("Authentication required.",401,"sign_in");
 if(!(auth.data.user.email_confirmed_at||auth.data.user.confirmed_at))return json("Email verification required.",403,"email_verification");
 return json("Use the owner-bound central production workflow.",status,code);
 }catch{return json("Authentication unavailable.",503,"authentication_unavailable");}
}
export async function POST(request:Request){return denied(request,503,"heygen_central_approval_required");}
export async function GET(request:Request){return denied(request,403,"heygen_owner_status_required");}
