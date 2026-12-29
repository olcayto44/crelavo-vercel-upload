import {supabaseAdmin} from "@/lib/supabase";
import {getBusinessListingCategories,getBusinessListings} from "@/lib/providers/dataforseo";
import {catalogHasCategory,parseSpaceReport,spaceResearchSpec} from "@/lib/b2b-space-research";

export async function runSpaceResearch(day:string){
 if(process.env.B2B_SPACE_RESEARCH_ENABLED!=="true")return {ok:true as const,skipped:"disabled"};
 const s=spaceResearchSpec(day),db=supabaseAdmin();
 // Reserve before any paid query. Duplicate reservations do not repeat a provider request.
 const reservation=await db.from("b2b_space_research_runs").insert({research_day:day,market:s.market.id,segment:s.segment.id,provider_category:s.category,suggested_service:s.segment.useCase,requested:s.limit,status:"reserved"});
 if(reservation.error)return reservation.error.code==="23505"?{ok:true as const,skipped:"already_reserved"}:{ok:false as const,status:503};
 try{
  const catalog=await getBusinessListingCategories();
  if(!catalogHasCategory(catalog,s.category))throw Error("unverified category");
  const raw=await getBusinessListings({coordinate:s.market.coordinate,category:s.category,limit:s.limit,signal:AbortSignal.timeout(25000)});
  const result=parseSpaceReport(raw,day);
  const saved=await db.rpc("complete_b2b_space_research",{p_day:day,p_received:result.received,p_cost:result.providerCostUsd,p_companies:result.companies});
  if(saved.error||typeof saved.data!=="number")return {ok:false as const,status:503};
  return {ok:true as const,received:result.received,qualified:result.qualified,added:saved.data};
 }catch{
  // No retry after ambiguous provider response; keep reservation even if failure update is unavailable.
  await db.from("b2b_space_research_runs").update({status:"failed",completed_at:new Date().toISOString()}).eq("research_day",day).eq("status","reserved");
  return {ok:false as const,status:502};
 }
}
