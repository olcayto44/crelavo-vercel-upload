import {z} from "zod";
import {websiteHasAdminPackage} from "@/lib/website-customer-delivery";
import {changeSavedWebsiteMedia} from "@/lib/website-saved-media";
import {WebsiteHeroMediaList} from "@/lib/website-hero-media";

import {buildWebsiteAdminPreview} from "@/lib/website-admin-preview";
import {parsePaidCMS,websitePaidCMSModules} from "@/lib/website-paid-cms";
import {buildWebsiteSelfHostedBundle} from "@/lib/website-selfhost-bundle";
import {paidRevisionQuote,proposePaidWebsiteRevision,prepareWebsiteRevisionContext,applySavedPaidRevision} from "@/lib/website-paid-revision";
import {rejectSuspiciousText} from "@/lib/security";
import {bearerTokenFromRequest,supabaseAdmin} from "@/lib/supabase";
import {rateLimit} from "@/lib/security";
import {websiteCreditDeliveryProof} from "@/lib/assistant-work/website-paid-delivery";
import {productionWebsiteDraftScope,readBoundedWebsiteJson,WebsiteDraftSave} from "@/lib/website-production-draft";
import {WebsiteDesignSpec} from "@/lib/website-design-schema";
import {websiteEditorTestEnvironment} from "@/lib/website-editor-test-environment";
import {buildDeliveryEntries,buildDeliveryZip} from "@/lib/automatic-delivery-builder";
import {parseWebsiteAssistantRequest,applyWebsiteRevision} from "@/lib/website-assistant-revision";
import {websiteRevisionCommercialPlan} from "@/lib/website-revision-commercial-plan";
import {paidDesignHistory,paidDesignRevision,renderPaidWebsiteDesign} from "@/lib/website-paid-design";
export const runtime="nodejs";export const dynamic="force-dynamic";export const maxDuration=60;
const out=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store","X-Robots-Tag":"noindex,nofollow"}});
async function owned(request:Request){
 const production=productionWebsiteDraftScope(),test=production?null:websiteEditorTestEnvironment();
 if(!production&&!test)return {response:out({ok:false,code:"not_available"},503)} as const;
 const token=bearerTokenFromRequest(request);if(!token)return {response:out({ok:false,code:"sign_in"},401)} as const;
 const id=z.string().uuid().safeParse(new URL(request.url).searchParams.get("projectId"));if(!id.success)return {response:out({ok:false,code:"invalid_project"},400)} as const;
 const db=test?test.db:supabaseAdmin(),{data:auth,error:authError}=await db.auth.getUser(token);if(authError||!auth.user||!(auth.user.email_confirmed_at||auth.user.confirmed_at))return {response:out({ok:false,code:"sign_in"},401)} as const;
 const actor=auth.user.id;if(test&&(actor!==test.owner||id.data!==test.projectId))return {response:out({ok:false,code:"project_not_found"},404)} as const;
 if(!rateLimit({key:"website-paid-design:"+actor,limit:90,windowMs:60000}).allowed)return {response:out({ok:false,code:"rate_limit"},429)} as const;
 const {data:row,error}=await db.from("production_requests").select("id,user_id,production_type,status,reserved_credits,output_json,updated_at").eq("id",id.data).eq("user_id",actor).eq("production_type","website").maybeSingle();
 if(error)return {response:out({ok:false,code:"storage_unavailable"},503)} as const;if(!row)return {response:out({ok:false,code:"project_not_found"},404)} as const;
 const {data:proof,error:proofError}=await db.from("website_credit_reservations").select("state,credits").eq("production_id",id.data).eq("user_id",actor).maybeSingle();
 if(proofError||!websiteCreditDeliveryProof(row,proof))return {response:out({ok:false,code:"paid_delivery_required"},409)} as const;
 const design=WebsiteDesignSpec.safeParse(row.output_json?.plan?.editableDesign);
 if(!design.success)return {response:out({ok:false,code:"visual_editor_unavailable"},409)} as const;
 const limit=row.output_json?.websiteAssistant?.packId==="landing_page"?1:5;
 return {db,row,actor,design:design.data,limit,testOnly:!!test} as const;
}
type Owned=Exclude<Awaited<ReturnType<typeof owned>>,{response:Response}>;
function revisionProviderKey(a:Owned){
 if(a.testOnly)return process.env.STUDIO_WEBSITE_EDITOR_TEST_AI_MAX_MICRO_USD==="50000"?process.env.STUDIO_AGENT_TEST_PROVIDER_KEY?.trim()||"": "";
 return process.env.CRELAVO_WEBSITE_INCLUDED_AI_REVISION_ENABLED==="true"?process.env.OPENAI_API_KEY?.trim()||"":"";
}
// A single explicitly confirmed second isolated request is permitted only
// after a metered, conclusively empty first result; preserve the entire receipt.
function isolatedRevisionRetry(a:Owned){
 const v=a.row.output_json?.websiteAIRevision;
 return a.testOnly&&v?.state==="review_required"&&v.failureCode==="revision_no_supported_changes"&&!v.proposal&&Array.isArray(a.row.output_json.websiteAIRevisionAttempts??[])&&(a.row.output_json.websiteAIRevisionAttempts??[]).length===0&&Number.isSafeInteger(v.maximumMicroUSD)&&v.maximumMicroUSD>0&&v.maximumMicroUSD<50000&&v.receipt?.model==="gpt-6.1-terra"&&/^chatcmpl-[a-zA-Z0-9_-]{1,180}$/.test(v.receipt?.requestId??"")&&Number.isSafeInteger(v.receipt?.estimatedMicroUSD)&&v.receipt.estimatedMicroUSD>0&&v.receipt.estimatedMicroUSD<=v.maximumMicroUSD?v:null;
}
function view(a:Owned){const output=a.row.output_json;return {ok:true,version:Number(output.websiteDesignVersion??1),design:a.design,history:paidDesignHistory(output).map(({version,createdAt})=>({version,createdAt})),pageLimit:a.limit,cms:output.websiteCMS??{articles:[],catalog:[]},cmsVersion:Number(output.websiteCMSVersion??0),adminAvailable:websiteHasAdminPackage(output),cmsModules:websiteHasAdminPackage(output)?websitePaidCMSModules(output.plan?.approvedIndustryScope??undefined):[],revisionAvailable:!!revisionProviderKey(a)&&(!output.websiteAIRevision||!!isolatedRevisionRetry(a)),revisionRetryTestOnly:!!isolatedRevisionRetry(a),revisionState:output.websiteAIRevision?.state==="claimed"?"review_required":output.websiteAIRevision?.state==="proposed"?"proposed":output.websiteAIRevision?.state==="applied"?"applied":output.websiteAIRevision?"review_required":!!revisionProviderKey(a)?"available":"unavailable",revisionTestOnly:a.testOnly,revisionProposal:output.websiteAIRevision?.state==="proposed"?output.websiteAIRevision.proposal:null};}
export async function GET(request:Request){try{const a=await owned(request);if("response" in a)return a.response;
 const q=new URL(request.url).searchParams;
 if(q.get("operation")==="isolated-zip"){
  if(!a.testOnly)return out({ok:false,code:"not_available"},403);
  if(q.get("version")!==String(a.row.output_json.websiteDesignVersion??1)||q.get("cmsVersion")!==String(a.row.output_json.websiteCMSVersion??0))return out({ok:false,code:"version_conflict"},409);
  const entries=buildDeliveryEntries({...a.row,title:"Isolated Website acceptance"});
  const zip=buildDeliveryZip(entries);
  if(!zip.length||zip.length>25000000)return out({ok:false,code:"delivery_size_limit"},409);
  return new Response(new Uint8Array(zip),{headers:{"Content-Type":"application/zip","Content-Disposition":'attachment; filename="website-test-source.zip"',"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 }
 return out(view(a));}catch{return out({ok:false,code:"project_unavailable"},503);}}
// Briefly protect an in-flight revision's receipt checkpoint against concurrent
// edits in another tab. Legacy/stale claims remain available for manual editing.
function activeRevisionClaim(a:Owned){
 const revision=a.row.output_json?.websiteAIRevision;
 const started=Date.parse(revision?.claimStartedAt??"");
 return revision?.state==="claimed"&&Number.isFinite(started)&&started<=Date.now()&&Date.now()-started<120000;
}
async function save(a:Owned,version:number,design:unknown,revisionApplied=false){
 if(activeRevisionClaim(a))return out({ok:false,code:"revision_in_progress"},409);
 if(version!==Number(a.row.output_json.websiteDesignVersion??1))return out({ok:false,code:"version_conflict"},409);
 const parsed=WebsiteDesignSpec.parse(design);const now=new Date().toISOString(),next=paidDesignRevision(a.row.output_json,parsed,a.limit,now);
 if(revisionApplied)Object.assign(next,{websiteAIRevision:{...a.row.output_json.websiteAIRevision,state:"applied"}});
 if(Buffer.byteLength(JSON.stringify(next))>7000000)return out({ok:false,code:"project_size_limit"},413);
 const {data,error}=await a.db.from("production_requests").update({output_json:next,updated_at:now}).eq("id",a.row.id).eq("user_id",a.actor).eq("status","ready").eq("updated_at",a.row.updated_at).select("id").maybeSingle();
 if(error)return out({ok:false,code:"storage_unavailable"},503);if(!data)return out({ok:false,code:"version_conflict"},409);
 return out({ok:true,version:next.websiteDesignVersion,history:paidDesignHistory(next).map(({version,createdAt})=>({version,createdAt}))});
}
export async function PUT(request:Request){try{const a=await owned(request);if("response" in a)return a.response;const p=WebsiteDraftSave.parse(await readBoundedWebsiteJson(request,50000));return await save(a,p.version,p.design);}catch{return out({ok:false,code:"invalid_design"},422);}}
export async function PATCH(request:Request){try{const a=await owned(request);if("response" in a)return a.response;const p=z.strictObject({version:z.number().int().positive(),restoreVersion:z.number().int().positive()}).parse(await readBoundedWebsiteJson(request,1024));const old=paidDesignHistory(a.row.output_json).find(h=>h.version===p.restoreVersion);if(!old)return out({ok:false,code:"version_not_found"},404);return await save(a,p.version,old.design);}catch{return out({ok:false,code:"restore_unavailable"},422);}}
export async function POST(request:Request){try{const a=await owned(request);if("response" in a)return a.response;
 if(new URL(request.url).searchParams.get("operation")==="admin-preview"){if(!websiteHasAdminPackage(a.row.output_json))return out({ok:false,code:"cms_package_required"},403);return out({ok:true,pages:buildWebsiteAdminPreview(a.design)});}
 if(new URL(request.url).searchParams.has("format"))return out({ok:false,code:"use_saved_delivery"},403);
 const operation=new URL(request.url).searchParams.get("operation");
 if(activeRevisionClaim(a)&&(operation==="media"||operation==="cms"||operation==="revision"))return out({ok:false,code:"revision_in_progress"},409);
 if(a.testOnly&&operation==="cms")return out({ok:false,code:"isolated_paid_operations_disabled"},403);
 if(a.testOnly&&(operation==="revision"||operation==="revision-preview"||operation==="revision-quote")&&!revisionProviderKey(a))return out({ok:false,code:"isolated_paid_operations_disabled"},403);
 if(operation==="media"){
 const output=a.row.output_json,version=Number(output.websiteDesignVersion??1),raw=await readBoundedWebsiteJson(request,190000) as any;
 if(raw?.action==="list")return out({ok:true,version,media:WebsiteHeroMediaList.parse(output.plan.websiteHeroMedia??[])});
 if(a.testOnly)return out({ok:false,code:"isolated_paid_operations_disabled"},403);
 if(raw?.version!==version)return out({ok:false,code:"version_conflict"},409);
 const now=new Date().toISOString(),next=await changeSavedWebsiteMedia(output,raw,a.limit,now);
 if(Buffer.byteLength(JSON.stringify(next))>7000000)return out({ok:false,code:"project_size_limit"},413);
 const r=await a.db.from("production_requests").update({output_json:next,updated_at:now}).eq("id",a.row.id).eq("user_id",a.actor).eq("status","ready").eq("updated_at",a.row.updated_at).select("id").maybeSingle();
 return r.error?out({ok:false,code:"storage_unavailable"},503):!r.data?out({ok:false,code:"version_conflict"},409):out({ok:true,version:next.websiteDesignVersion});
 }
 if(operation==="cms"){
  const p=z.strictObject({version:z.number().int().nonnegative(),cms:z.unknown()}).parse(await readBoundedWebsiteJson(request,700000));
  const output=a.row.output_json,scope=output.plan?.approvedIndustryScope;
  if(!scope||a.row.output_json.websiteAssistant?.packId!=="website_basic_admin")return out({ok:false,code:"cms_package_required"},403);
  if(p.version!==Number(output.websiteCMSVersion??0))return out({ok:false,code:"version_conflict"},409);
  const cms=parsePaidCMS(p.cms,scope);
  buildWebsiteSelfHostedBundle({design:a.design,revision:Number(output.websiteDesignVersion??1),...cms,heroMedia:output.plan?.websiteHeroMedia??[]});
  const next={...output,websiteCMS:cms,websiteCMSVersion:p.version+1};
  const {data,error}=await a.db.from("production_requests").update({output_json:next,updated_at:new Date().toISOString()}).eq("id",a.row.id).eq("user_id",a.actor).eq("status","ready").eq("updated_at",a.row.updated_at).select("id").maybeSingle();
  return error?out({ok:false,code:"storage_unavailable"},503):!data?out({ok:false,code:"version_conflict"},409):out({ok:true,cms,cmsVersion:p.version+1});
 }
 if(operation==="quick-edit"){
  // Deterministic, free editor commands; not AI inference. Every application is
  // bound to the same saved version and the exact previewed result hash.
  const p=z.strictObject({action:z.enum(["preview","apply"]),version:z.number().int().positive(),page:z.string().min(1).max(49),instruction:z.string().trim().min(3).max(1500),resultHash:z.string().regex(/^[a-f0-9]{64}$/).optional()}).parse(await readBoundedWebsiteJson(request,6000));
  const output=a.row.output_json;
  if(p.version!==Number(output.websiteDesignVersion??1))return out({ok:false,code:"version_conflict"},409);
  if(!a.design.pages.some(page=>page.slug===p.page))return out({ok:false,code:"page_not_found"},404);
  try{
   const commands=parseWebsiteAssistantRequest(p.instruction,p.version,p.page,a.design);
   const next=applyWebsiteRevision(a.design,p.version,commands);
   const rendered=renderPaidWebsiteDesign(next.design,a.limit,output.plan?.websiteHeroMedia??[],output.plan?.approvedIndustryScope??undefined);
   if(p.action==="apply"){
    if(p.resultHash!==rendered.hash)return out({ok:false,code:"preview_changed"},409);
    return await save(a,p.version,rendered.design);
   }
   const css=rendered.files.find(f=>f.path==="styles.css")!.content;
   return out({ok:true,version:p.version,resultHash:rendered.hash,commandCount:commands.commands.length,pages:rendered.files.filter(f=>f.path.endsWith(".html")).map(f=>({path:f.path,content:f.content.replace('<link rel="stylesheet" href="./styles.css">',()=>"<style>"+css+"</style>")})),additionalCredits:0,providerCalled:false});
  }catch(e){const code=e instanceof Error?e.message:"";return out({ok:false,code:code==="unsupported_command"?"quick_edit_unsupported":code==="no_changes"?"quick_edit_no_changes":"quick_edit_invalid_or_unsupported"},422);}
 }
 if(operation==="commercial-revision-estimate"){
  // Isolated acceptance only: a candidate estimate is never a checkout offer.
  // Do not reserve, debit, create a job or call the model from this operation.
  if(!a.testOnly)return out({ok:false,code:"not_available"},403);
  const p=z.strictObject({version:z.number().int().positive(),instruction:z.string().trim().min(3).max(1500)}).parse(await readBoundedWebsiteJson(request,6000));
  if(p.version!==Number(a.row.output_json.websiteDesignVersion??1))return out({ok:false,code:"version_conflict"},409);
  if(!rejectSuspiciousText([p.instruction]).ok)return out({ok:false,code:"invalid_revision_instruction"},400);
  const wallet=await a.db.from("credit_balances").select("balance,reserved").eq("user_id",a.actor).maybeSingle();
  if(wallet.error||!wallet.data)return out({ok:false,code:"credit_policy_unavailable"},503);
  const {balance,reserved}=wallet.data;
  if(!Number.isSafeInteger(balance)||!Number.isSafeInteger(reserved)||reserved<0||balance<reserved)return out({ok:false,code:"credit_policy_unavailable"},503);
  try{
   const plan=websiteRevisionCommercialPlan(prepareWebsiteRevisionContext({siteId:a.row.id,version:p.version,design:a.design}),p.instruction,a.actor,balance-reserved);
   return out({ok:true,...plan,testOnly:true,providerCalled:false,creditsReserved:0,creditsCharged:0});
  }catch{return out({ok:false,code:"revision_tariff_unavailable"},422);}
 }
 if(operation==="revision-quote"){
  if(!revisionProviderKey(a))return out({ok:false,code:"revision_not_enabled"},503);
  const retry=isolatedRevisionRetry(a);if(a.row.output_json.websiteAIRevision&&!retry)return out({ok:false,code:"included_revision_already_requested"},409);
  const p=z.strictObject({version:z.number().int().positive(),instruction:z.string().trim().min(3).max(1500)}).parse(await readBoundedWebsiteJson(request,6000));
  if(p.version!==Number(a.row.output_json.websiteDesignVersion??1))return out({ok:false,code:"version_conflict"},409);
  if(!rejectSuspiciousText([p.instruction]).ok)return out({ok:false,code:"invalid_revision_instruction"},400);
  const quote=paidRevisionQuote(prepareWebsiteRevisionContext({siteId:a.row.id,version:p.version,design:a.design}),p.instruction);
  if(quote.maximumMicroUSD+(retry?.maximumMicroUSD??0)>50000)return out({ok:false,code:"revision_budget_exceeded"},422);
  return out({ok:true,...quote,testOnly:a.testOnly,providerCalled:false});
 }
 if(operation==="revision-preview"){
  const p=z.strictObject({version:z.number().int().positive()}).parse(await readBoundedWebsiteJson(request,1024));
  if(p.version!==Number(a.row.output_json.websiteDesignVersion??1))return out({ok:false,code:"version_conflict"},409);
  const output=a.row.output_json,context=prepareWebsiteRevisionContext({siteId:a.row.id,version:p.version,design:a.design});
  const design=applySavedPaidRevision(context,output.websiteAIRevision),rendered=renderPaidWebsiteDesign(design,a.limit,output.plan?.websiteHeroMedia??[],output.plan?.approvedIndustryScope??undefined),css=rendered.files.find(f=>f.path==="styles.css")!.content;
  return out({ok:true,pages:rendered.files.filter(f=>f.path.endsWith(".html")).map(f=>({path:f.path,content:f.content.replace('<link rel="stylesheet" href="./styles.css">',()=>"<style>"+css+"</style>")}))});
 }
 if(operation==="revision"){
  const p=z.discriminatedUnion("action",[z.strictObject({action:z.literal("propose"),version:z.number().int().positive(),instruction:z.string().trim().min(3).max(1500),confirmIncludedRevision:z.literal(true),quoteHash:z.string().regex(/^[a-f0-9]{64}$/).optional(),confirmIsolatedProviderSpend:z.literal(true).optional()}),z.strictObject({action:z.literal("apply"),version:z.number().int().positive()})]).parse(await readBoundedWebsiteJson(request,6000));
  const output=a.row.output_json,version=Number(output.websiteDesignVersion??1);
  if(p.version!==version)return out({ok:false,code:"version_conflict"},409);
  const context=prepareWebsiteRevisionContext({siteId:a.row.id,version,design:a.design});
  if(p.action==="apply")return await save(a,version,applySavedPaidRevision(context,output.websiteAIRevision),true);
  const providerKey=revisionProviderKey(a);if(!providerKey)return out({ok:false,code:"revision_not_enabled"},503);
  if(a.testOnly&&p.confirmIsolatedProviderSpend!==true)return out({ok:false,code:"isolated_provider_confirmation_required"},403);
  const retry=isolatedRevisionRetry(a);if(output.websiteAIRevision&&!retry)return out({ok:false,code:"included_revision_already_requested"},409);
  const safety=rejectSuspiciousText([p.instruction]);if(!safety.ok)return out({ok:false,code:"invalid_revision_instruction"},400);
  const quote=paidRevisionQuote(context,p.instruction);
  if(quote.maximumMicroUSD+(retry?.maximumMicroUSD??0)>50000||(a.testOnly||p.quoteHash!==undefined)&&p.quoteHash!==quote.quoteHash)return out({ok:false,code:"revision_quote_changed"},409);
  // One included bounded proposal per settled paid project, no extra customer debit.
  // Claim durably before provider; no retry after a timeout or concurrent update.
  let claimed={...output,...(retry?{websiteAIRevisionAttempts:[retry]}:{}),websiteAIRevision:{state:"claimed",baseVersion:version,baseHash:context.baseHash,quoteHash:quote.quoteHash,maximumMicroUSD:quote.maximumMicroUSD,claimStartedAt:new Date().toISOString()}},at=new Date().toISOString();
  const {data:claim,error:claimError}=await a.db.from("production_requests").update({output_json:claimed,updated_at:at}).eq("id",a.row.id).eq("user_id",a.actor).eq("status","ready").eq("updated_at",a.row.updated_at).select("id").maybeSingle();
  if(claimError||!claim)return out({ok:false,code:"revision_claim_unconfirmed"},409);
  try{
   const result=await proposePaidWebsiteRevision(context,p.instruction,providerKey,fetch,async receipt=>{
    const stamped=new Date().toISOString(),evidence={...claimed,websiteAIRevision:{...claimed.websiteAIRevision,receipt,invoicePending:true}};
    const saved=await a.db.from("production_requests").update({output_json:evidence,updated_at:stamped}).eq("id",a.row.id).eq("user_id",a.actor).eq("status","ready").eq("updated_at",at).select("id").maybeSingle();
    if(saved.error||!saved.data)throw Error("revision_receipt_storage_unconfirmed");
    claimed=evidence;at=stamped;
   });
   renderPaidWebsiteDesign(result.design,a.limit,output.plan?.websiteHeroMedia??[],output.plan?.approvedIndustryScope??undefined);
   const next={...claimed,websiteAIRevision:{...claimed.websiteAIRevision,state:"proposed",proposal:result.proposal,receipt:result.receipt,invoicePending:true}};
   const {data,error}=await a.db.from("production_requests").update({output_json:next,updated_at:new Date().toISOString()}).eq("id",a.row.id).eq("user_id",a.actor).eq("status","ready").eq("updated_at",at).select("id").maybeSingle();
   if(error||!data)return out({ok:false,code:"revision_outcome_unconfirmed"},409);
   return out({ok:true,proposal:result.proposal,design:result.design,additionalCredits:0});
  }catch(e){
   const raw=e instanceof Error?e.message:"",code=/^revision_(?:[a-z_]{1,60}|provider_http_[1-5][0-9]{2})$/.test(raw)?raw:"revision_result_unverified";
   console.warn("[website-revision]",JSON.stringify({code}));
   const failed={...claimed,websiteAIRevision:{...claimed.websiteAIRevision,state:"review_required",failureCode:code,reviewAt:new Date().toISOString()}};
   // Compare-and-swap protects a newer saved design or a concurrent update.
   const recorded=await a.db.from("production_requests").update({output_json:failed,updated_at:new Date().toISOString()}).eq("id",a.row.id).eq("user_id",a.actor).eq("status","ready").eq("updated_at",at).select("id").maybeSingle();
   if(recorded.error||!recorded.data)return out({ok:false,code:"revision_outcome_unconfirmed"},409);
   return out({ok:false,code:["revision_no_supported_changes","revision_clarification_needed","revision_already_set","revision_output_incomplete","revision_commands_invalid"].includes(code)?code:"revision_outcome_unconfirmed"},409);
  }
 }
 const rendered=renderPaidWebsiteDesign(await readBoundedWebsiteJson(request,48000),a.limit,a.row.output_json?.plan?.websiteHeroMedia??[],a.row.output_json?.plan?.approvedIndustryScope??undefined),css=rendered.files.find(f=>f.path==="styles.css")!.content;
 return out({ok:true,pages:rendered.files.filter(f=>f.path.endsWith(".html")).map(f=>({path:f.path,content:f.content.replace('<link rel="stylesheet" href="./styles.css">',()=>"<style>"+css+"</style>")}))});
 }catch{return out({ok:false,code:"invalid_design"},422);}}
