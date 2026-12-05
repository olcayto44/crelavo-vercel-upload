import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {businessAllowanceWindow} from "@/lib/business-whop-event";
import {noStoreJson} from "@/lib/security";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 try{
 const token=bearerTokenFromRequest(request);
 if(!token)return noStoreJson({error:"Sign in required."},{status:401});
 const db=supabaseAdmin(),auth=await db.auth.getUser(token);
 const user=auth.data.user;
 if(auth.error||!user||!user.email_confirmed_at)return noStoreJson({error:"Session verification failed."},{status:401});
 if(process.env.CRELAVO_BUSINESS_ENTITLEMENTS_READ_ENABLED!=="1")return noStoreJson({status:"not_enabled",productionEnabled:false});
 const now=new Date().toISOString();
 const terms=await db.from("business_creative_terms").select("id,package_id,billing,status,payment_id,membership_id,starts_at,ends_at,images_limit,videos_limit,seconds_limit").eq("user_id",user.id).eq("status","active").lte("starts_at",now).gt("ends_at",now).limit(2);
 if(terms.error)return noStoreJson({error:"Creative subscription data unavailable."},{status:503});
 if(!terms.data?.length)return noStoreJson({status:"no_active_subscription",productionEnabled:false});
 if(terms.data.length!==1)return noStoreJson({error:"Multiple active terms require review."},{status:409});
 const t=terms.data[0],billing=t.billing;
 const payment=await db.rpc("business_payment_journal_clear",{p_payment:t.payment_id,p_membership:t.membership_id});
 if(payment.error||payment.data!==true)return noStoreJson({status:"payment_review",productionEnabled:false});
 if(billing!=="annual"&&billing!=="monthly")return noStoreJson({error:"Invalid subscription period."},{status:409});
 const w=businessAllowanceWindow(t.starts_at,t.ends_at,now,billing);
 if(!w)return noStoreJson({error:"Invalid subscription period."},{status:409});
 const period=await db.from("business_creative_periods").select("starts_at,ends_at,images_limit,videos_limit,seconds_limit,images_used,videos_used,seconds_used,images_reserved,videos_reserved,seconds_reserved").eq("term_id",t.id).eq("user_id",user.id).eq("period_index",w.index).maybeSingle();
 if(period.error)return noStoreJson({error:"Creative usage data unavailable."},{status:503});
 const p=period.data;
 if(p&&(Date.parse(p.starts_at)!==Date.parse(w.start)||Date.parse(p.ends_at)!==Date.parse(w.end)))return noStoreJson({error:"Creative usage period requires review."},{status:409});
 const quotas=(["images","videos","seconds"] as const).map(name=>{
 const limit=t[`${name}_limit`],used=p?p[`${name}_used`]:0,reserved=p?p[`${name}_reserved`]:0;
 if(![limit,used,reserved].every(n=>Number.isSafeInteger(n)&&n>=0)||used+reserved>limit||(p&&p[`${name}_limit`]!==limit))return null;
 return {name,limit,used,reserved,available:limit-used-reserved};
 });
 if(quotas.some(q=>!q))return noStoreJson({error:"Creative balance requires review."},{status:409});
 return noStoreJson({status:"active",package:t.package_id,billing,period:w,quotas,productionEnabled:false});
 }catch{return noStoreJson({error:"Creative account data unavailable."},{status:503})}
}
