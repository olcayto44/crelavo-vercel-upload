import {createHmac,randomUUID} from "node:crypto";
import {createClient} from "@supabase/supabase-js";
const root="https://yahegfagwxvixjnybkaw.supabase.co",company="biz_NzUNLBa0iKX4KW",title="Crelavo Extra Creative Services";
if(process.env.VERCEL_ENV!=="production"||process.env.VERCEL_GIT_COMMIT_REF!=="release/business-managed-20261205"||process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/,"")!==root||!process.env.SUPABASE_SERVICE_ROLE_KEY){console.log("BUSINESS ACCEPTANCE: exact production context unavailable; skipped");process.exit(0);}
const db=createClient(root,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const whopKey=process.env.WHOP_API_KEY?.trim();
async function whop(path,body){if(!whopKey)throw Error("whop_key_missing");const r=await fetch("https://api.whop.com/api/v1/"+path,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+whopKey,"Content-Type":"application/json",Accept:"application/json","Api-Version-Date":"2026-11-25"},...(body?{body:JSON.stringify(body)}:{}),redirect:"error",signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error("whop_http_"+r.status);return r.json();}
async function list(path,extra={}){const rows=[];let cursor="";for(let i=0;i<20;i++){const q=new URLSearchParams({company_id:company,first:"50",...extra,...(cursor?{after:cursor}:{})});const p=await whop(path+"?"+q);if(!Array.isArray(p.data)||typeof p.page_info?.has_next_page!=="boolean")throw Error("provider_list_unconfirmed");rows.push(...p.data);if(!p.page_info.has_next_page)return rows;const next=p.page_info.end_cursor;if(typeof next!=="string"||!next||next===cursor)throw Error("provider_cursor_unconfirmed");cursor=next;}throw Error("provider_list_incomplete");}
async function run(purpose,fn){const now=new Date().toISOString();const claim=await db.from("business_release_provider_acceptance").update({state:"claimed",claimed_at:now}).eq("purpose",purpose).eq("state","pending").gt("expires_at",now).select("purpose").maybeSingle();if(claim.error||!claim.data){console.log("BUSINESS ACCEPTANCE "+purpose+": no valid once-only claim");return;}
let result;try{result=await fn();}catch(e){const m=e instanceof Error?e.message:"unknown";result={ok:false,reason:/^[a-z0-9_]{1,100}$/.test(m)?m:"operation_unconfirmed"};}
const saved=await db.from("business_release_provider_acceptance").update({state:result.ok?"completed":"review",completed_at:new Date().toISOString(),result}).eq("purpose",purpose).eq("state","claimed").select("purpose").maybeSingle();console.log("BUSINESS ACCEPTANCE "+purpose+": "+(saved.error||!saved.data?"evidence_save_unconfirmed":JSON.stringify(result)));}
await run("owner_email",async()=>{
const key=process.env.RESEND_API_KEY?.trim(),to=process.env.ADMIN_EMAIL?.trim().toLowerCase(),from=process.env.SUPPORT_FROM_EMAIL||"Crelavo <support@crelavo.com>";
if(!key||!to||!(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)))throw Error("owner_email_or_key_missing");
const r=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"crelavo-business-owner-acceptance-20261205"},body:JSON.stringify({from,to,subject:"Crelavo Business - email connection test",text:"This is the one-time Crelavo Business launch verification requested by the account owner. No customer payment or subscription was created. If you receive this message, please confirm receipt."}),redirect:"error",signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error("resend_http_"+r.status);const d=await r.json();if(typeof d.id!=="string"||!d.id||d.id.length>160)throw Error("resend_id_unconfirmed");let delivery="accepted";try{const v=await fetch("https://api.resend.com/emails/"+encodeURIComponent(d.id),{headers:{Authorization:"Bearer "+key},redirect:"error",signal:AbortSignal.timeout(10000)});if(v.ok){const p=await v.json();if(["sent","delivered","bounced","delivery_delayed","complained","failed"].includes(p.last_event))delivery=p.last_event;}}catch{}return {ok:!["bounced","failed","complained"].includes(delivery),providerAccepted:true,delivery};
});
await run("webhook_test",async()=>{
const hooks=await list("webhooks"),matches=hooks.filter(h=>h.enabled===true&&["https://www.crelavo.com/api/webhooks/whop","https://crelavo.com/api/webhooks/whop"].includes(h.url));
if(matches.length!==1)return {ok:false,reason:"exact_webhook_not_unique",matchingEndpoints:matches.length};
const h=matches[0],required=["payment.succeeded","payment.failed","membership.activated","membership.deactivated","refund.created","dispute.created"],events=Array.isArray(h.events)?h.events:[],missing=required.filter(x=>!events.includes(x));
if(!/^hook_[A-Za-z0-9_-]{3,150}$/.test(h.id))throw Error("webhook_id_unverified");
const r=await whop("webhooks/"+encodeURIComponent(h.id)+"/test",{event:"product.updated"});
const status=Number(r.status),accepted=r.success===true&&status>=200&&status<300&&r.body?.received===true;
return {ok:accepted&&missing.length===0,testEvent:"product.updated",providerDelivered:accepted,httpStatus:status,missingEvents:missing};
});
await run("extra_product",async()=>{
const required=["prod_BrcoF5zNkFCrC","prod_7dR0U8CthYwDg","prod_YYfWWkuq4Yb2W"];
let rows=null,stage="list";
for(const account of ["company_id","account_id"]){for(const visibility of [{visibilities:"all"},{},{"visibilities[]":"all"}]){
 try{let page="",all=[];for(let i=0;i<20;i++){const q=new URLSearchParams({[account]:company,first:"50",...visibility,...(page?{after:page}:{})});const r=await whop("products?"+q);if(!Array.isArray(r.data)||typeof r.page_info?.has_next_page!=="boolean")throw Error("provider_list_unconfirmed");all.push(...r.data);if(!r.page_info.has_next_page){if(required.every(id=>all.some(x=>x.id===id)))rows=all;break;}const next=r.page_info.end_cursor;if(typeof next!=="string"||!next||next===page)break;page=next;}if(rows)break;}catch{} }if(rows)break;}
if(!rows)return {ok:false,reason:"complete_company_product_list_unconfirmed"};
const matched=rows.filter(p=>String(p.title??"").trim().toLowerCase()===title.toLowerCase()||p.metadata?.crelavo_business_service==="extra_creative_v1");
if(matched.length>1)return {ok:false,reason:"duplicate_product_review"};
let id,created=false;
try{if(matched.length===1){id=matched[0].id;}else{stage="create";const p=await whop("products",{company_id:company,title,description:"Additional managed creative production quoted separately by the Crelavo team. No recurring subscription or Studio credits.",visibility:"hidden",global_affiliate_status:"disabled",member_affiliate_status:"disabled",collect_shipping_address:false,send_welcome_message:false,metadata:{crelavo_business_service:"extra_creative_v1"}});id=p.id;created=true;}
if(!/^prod_[A-Za-z0-9_-]{3,150}$/.test(id))throw Error("extra_product_id_unconfirmed");stage="verify";const p=await whop("products/"+encodeURIComponent(id));const valid=p.id===id&&p.title===title&&(p.company?.id??p.account?.id)===company&&p.visibility==="hidden"&&p.global_affiliate_status==="disabled"&&p.member_affiliate_status==="disabled";return {ok:valid,productId:id,created,visibility:p.visibility==="hidden"?"hidden":"review",affiliateDisabled:p.global_affiliate_status==="disabled"&&p.member_affiliate_status==="disabled",planCreated:false};
}catch(e){const m=e instanceof Error?e.message:"unknown";return {ok:false,stage,reason:/^[a-z0-9_]{1,100}$/.test(m)?m:"operation_unconfirmed",...(id&&/^prod_[A-Za-z0-9_-]{3,150}$/.test(id)?{productId:id}:{}),created};}
});
try{
 const previous=await db.from("business_release_provider_acceptance").select("result").eq("purpose","webhook_test").maybeSingle();
 if(!previous.error&&previous.data?.result?.reason==="whop_http_403"&&!previous.data.result.localSignature){
 const secret=process.env.WHOP_WEBHOOK_SECRET?.trim().replace(/^['"]|['"]$/g,"");if(secret){
 const body=JSON.stringify({type:"product.updated",data:{id:"prod_business_acceptance_fixture"}}),id="evt_business_signature_"+randomUUID(),ts=String(Math.floor(Date.now()/1000)),raw=secret.startsWith("whsec_")?secret.slice(6):secret;
 const sig=createHmac("sha256",Buffer.from(raw,"base64")).update(id+"."+ts+"."+body).digest("base64"),headers={"Content-Type":"application/json","webhook-id":id,"webhook-timestamp":ts,"webhook-signature":"v1,"+sig},url="https://www.crelavo.com/api/webhooks/whop";
 const good=await fetch(url,{method:"POST",headers,body,redirect:"error",signal:AbortSignal.timeout(15000)}),g=await good.json().catch(()=>({}));const bad=await fetch(url,{method:"POST",headers,body:body+" ",redirect:"error",signal:AbortSignal.timeout(15000)});
 const evidence={validSignatureAccepted:good.ok&&g.received===true&&g.ignored===true,tamperedRejected:bad.status===400,providerDelivery:false};
 const saved=await db.from("business_release_provider_acceptance").update({result:{...previous.data.result,localSignature:evidence}}).eq("purpose","webhook_test").eq("state","review");console.log("BUSINESS LOCAL SIGNATURE: "+(saved.error?"evidence_save_unconfirmed":JSON.stringify(evidence)));
 }}
}catch{console.log("BUSINESS LOCAL SIGNATURE: unconfirmed");}
console.log("BUSINESS ACCEPTANCE: complete; no charges, subscriptions or customer entitlements created.");
