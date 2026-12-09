import "server-only";
import {supabaseAdmin} from "@/lib/supabase";
import {whopProductForPlanId} from "@/lib/whop";
import {verifiedWhopPurchase} from "@/lib/whop-verified-revenue";
const key="whop_historical_reference_audit_v2";
type Obj=Record<string,unknown>;
const obj=(v:unknown):Obj=>v&&typeof v==="object"&&!Array.isArray(v)?v as Obj:{};
const str=(v:unknown)=>typeof v==="string"?v.trim():"";
const valid=(v:string,prefix:"mem"|"pay")=>new RegExp("^"+prefix+"_[A-Za-z0-9_-]{3,156}$").test(v);
const fresh=(v:unknown)=>{const t=Date.parse(str(v)),age=Date.now()-t;return Number.isFinite(age)&&age>=0&&age<86400000;};
type Counts={total:number,apiVerified:number,ownerVerified:number,planVerified:number,eligibleEvidence:number,unconfirmed:number;http:Record<string,number>;idMismatch:number;missingEmail:number;missingPlan:number;memberLookup:number;memberVerified:number;netAmountPresent:number;creditPending:number;previewPending:number};
const counts=():Counts=>({total:0,apiVerified:0,ownerVerified:0,planVerified:0,eligibleEvidence:0,unconfirmed:0,http:{},idMismatch:0,missingEmail:0,missingPlan:0,memberLookup:0,memberVerified:0,netAmountPresent:0,creditPending:0,previewPending:0});
type Db=ReturnType<typeof supabaseAdmin>;
async function retrieve(type:"memberships"|"payments"|"members",id:string,apiKey:string,c:Counts){
 const r=await fetch("https://api.whop.com/api/v1/"+type+"/"+encodeURIComponent(id),{method:"GET",headers:{Authorization:"Bearer "+apiKey,Accept:"application/json"},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(5000)});
 c.http[String(r.status)]=(c.http[String(r.status)]??0)+1;
 if(!r.ok)return null;
 const data=obj(await r.json());if(data.id!==id){c.idMismatch++;return null;}return data;
}
async function ownerVerified(db:Db,data:Obj,expected:string|null){
 const emails=[str(obj(data.user).email),str(data.customer_email)].filter(Boolean).map(e=>e.toLowerCase());
 const email=new Set(emails).size===1?emails[0]:"";
 if(!email||email.length>320)return false;
 const p=await db.from("profiles").select("id").eq("email",email).maybeSingle();
 if(p.error||!p.data?.id||(expected&&p.data.id!==expected))return false;
 const a=await db.auth.admin.getUserById(p.data.id);
 return !a.error&&!!a.data.user?.email_confirmed_at&&a.data.user.email?.trim().toLowerCase()===email;
}
// Evidence only. No wallet, subscription, fulfillment, provider mutation or customer identifiers in the result.
// Called from authenticated production cron; bounded historic candidates and daily cache.
export async function recordWhopHistoricalEvidence(db:Db=supabaseAdmin()){
 if(process.env.VERCEL_ENV!=="production")return;
 const old=await db.from("platform_configs").select("value").eq("key",key).maybeSingle();
 if(old.error)throw Error("whop_audit_state_unavailable");
 if(obj(old.data?.value).schemaVersion===3&&fresh(obj(old.data?.value).checkedAt))return;
 const apiKey=str(process.env.WHOP_API_KEY).replace(/^['"]|['"]$/g,"").replace(/^WHOP_API_KEY\s*=\s*/i,"").replace(/^Authorization\s*:\s*/i,"").replace(/^Bearer\s+/i,"").trim();
 const memberships=counts(),payments=counts();
 if(!apiKey)return;
 const [m,p]=await Promise.all([
  db.from("payment_provider_events").select("user_id,payload").eq("provider","whop").eq("event_type","membership.deactivated").order("created_at",{ascending:false}).limit(25),
  db.from("payment_fulfillments").select("user_id,whop_payment_id,plan_id,kind").eq("status","pending_user").order("created_at",{ascending:false}).limit(25)
 ]);
 if(m.error||p.error)throw Error("whop_audit_candidates_unavailable");
 const ms=new Map<string,{owner:string|null,plan:string,ambiguous:boolean}>();
 for(const row of m.data??[]){const v=obj(row.payload),id=str(v.recoveredMembershipId)||str(v.membershipId),plan=str(v.planId),owner=row.user_id??null;
  if(!valid(id,"mem"))continue;const old=ms.get(id);ms.set(id,{owner,plan,ambiguous:!!old&&(old.ambiguous||old.owner!==owner||old.plan!==plan)});}
 const ps=new Map<string,{owner:string|null,plan:string,kind:string}>();
 for(const row of p.data??[]){const id=str(row.whop_payment_id);if(valid(id,"pay"))ps.set(id,{owner:row.user_id??null,plan:str(row.plan_id),kind:str(row.kind)});}
 const audit=async(type:"memberships"|"payments",id:string,e:{owner:string|null,plan:string,ambiguous?:boolean,kind?:string},c:Counts)=>{
  c.total++;
  if(type==="payments"){if(e.kind==="credits")c.creditPending++;if(e.kind==="skipped_preview")c.previewPending++;}
  try{
   if(e.ambiguous)return;
   const data=await retrieve(type,id,apiKey,c);if(!data)return;c.apiVerified++;
   const plans=[str(obj(data.plan).id),str(data.plan_id),str(data.variant_id)].filter(Boolean);
   const plan=new Set(plans).size===1?plans[0]:"",mapped=whopProductForPlanId(plan);
   if(!plan)c.missingPlan++;
   if(!str(obj(data.user).email)&&!str(data.customer_email))c.missingEmail++;
   const planOk=!!mapped&&!!e.plan&&plan===e.plan;
   if(planOk)c.planVerified++;
   let ownerData=data;
   if(type==="payments"){
    const net=obj(data.amount_after_fees);
    if(net.currency==="usd"&&typeof net.amount==="string"&&/^\d{1,10}(?:\.\d{1,6})?$/.test(net.amount)&&Number(net.amount)>0)c.netAmountPresent++;
    // Read the documented account-scoped member only if the payment itself has no email.
    // Never infer identity from names, unverified metadata, or cross-account member records.
    if(!str(obj(data.user).email)&&!str(data.customer_email)){
     const memberId=str(data.member_id),account=str(data.account_id);
     if(/^mber_[A-Za-z0-9_-]{3,156}$/.test(memberId)&&/^biz_[A-Za-z0-9_-]{3,156}$/.test(account)){
      c.memberLookup++;
      const member=await retrieve("members",memberId,apiKey,c);
      if(member&&str(member.account_id)===account&&str(member.email)){c.memberVerified++;ownerData={...data,customer_email:str(member.email)};}
     }
    }
   }
   const ownerOk=await ownerVerified(db,ownerData,e.owner);if(ownerOk)c.ownerVerified++;
   const end=Date.parse(str(data.renewal_period_end));
   const evidence=type==="memberships"?Number.isFinite(end)&&end<=Date.now()&&!!str(data.canceled_at):!!verifiedWhopPurchase(data,id);
   if(planOk&&ownerOk&&evidence)c.eligibleEvidence++;
  }catch{c.http.exception=(c.http.exception??0)+1;/* aggregate only; no provider response or identifying data */}
  finally{ /* unconfirmed is derived below */ }
 };
 // Small parallel batches keep the video worker time budget bounded. Maximum 12 lookups per pass.
 const tasks=[...Array.from(ps,([id,e])=>()=>audit("payments",id,e,payments)),...Array.from(ms,([id,e])=>()=>audit("memberships",id,e,memberships))].slice(0,12);
 for(let i=0;i<tasks.length;i+=6)await Promise.all(tasks.slice(i,i+6).map(run=>run()));
 memberships.unconfirmed=memberships.total-memberships.eligibleEvidence;payments.unconfirmed=payments.total-payments.eligibleEvidence;
 const now=new Date().toISOString();
 const r=await db.from("platform_configs").upsert({key,value:{schemaVersion:3,checkedAt:now,memberships,payments,remainingCandidates:Math.max(0,ms.size+ps.size-tasks.length),mode:"read_only_no_credit_changes"},description:"Aggregate Whop historical reference audit; no personal data or financial mutations",updated_at:now},{onConflict:"key"});
 if(r.error)throw Error("whop_audit_write_unconfirmed");
}
