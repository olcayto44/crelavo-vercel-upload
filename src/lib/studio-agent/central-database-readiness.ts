import {supabaseAdmin} from "@/lib/supabase";

type DB=ReturnType<typeof supabaseAdmin>;
type Reason="billing_or_quota"|"authorization"|"rate_limited"|"unreachable"|"unconfirmed";
export type CentralDatabaseReadiness={ok:true}|{ok:false;reason:Reason};
function reasonFor(status:unknown):Reason{
 if(status===402)return "billing_or_quota";
 if(status===401||status===403)return "authorization";
 if(status===429)return "rate_limited";
 if(status===0||(typeof status==="number"&&status>=500))return "unreachable";
 return "unconfirmed";
}
// A bounded, read-only REST probe. No user rows, billing mutations or provider calls.
export async function checkCentralDatabase(db?:DB):Promise<CentralDatabaseReadiness>{
 try{
  const client=db??supabaseAdmin();
  const response=await client.from("platform_configs").select("key",{head:true}).limit(1).abortSignal(AbortSignal.timeout(5000));
  if(response.error||!Number.isInteger(response.status)||response.status<200||response.status>=300)return {ok:false,reason:reasonFor(response.status)};
  return {ok:true};
 }catch{return {ok:false,reason:"unreachable"};}
}
