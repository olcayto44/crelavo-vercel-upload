import {supabaseAdmin} from "@/lib/supabase";
import {b2bMarkets,b2bSectors,parseBusinessResearch} from "@/lib/b2b-research";
import {getBusinessListings} from "@/lib/providers/dataforseo";
export function researchDay(now=new Date()){return new Date(now.getTime()+3*3600000).toISOString().slice(0,10);}
export function dailySelection(day:string){
 const offset=Math.floor((Date.parse(day+"T00:00:00Z")-Date.parse("2026-12-14T00:00:00Z"))/86400000);
 if(!Number.isFinite(offset))throw Error("Invalid day");
 const cycle=((offset%48)+48)%48;
 return {market:b2bMarkets[cycle%8],sector:b2bSectors[(Math.floor(cycle/8)+cycle%8)%6],limit:1000 as const};
}
export async function runBusinessResearch(input:{market:string;sector:string;limit:25|250|1000;day:string}):Promise<{ok:true;result:ReturnType<typeof parseBusinessResearch>}|{ok:false;status:number;error:string}>{
 const market=b2bMarkets.find(m=>m.id===input.market),sector=b2bSectors.find(s=>s.id===input.sector);
 if(!market||!sector)throw Error("Invalid market or sector");
 const db=supabaseAdmin();
 const reservation=await db.from("b2b_research_runs").insert({research_day:input.day,market:market.id,sector:sector.id,requested:input.limit,status:"reserved"});
 // During a rolling deployment the old database may still enforce 250. No provider call has occurred.
 if(input.limit===1000 && reservation.error?.code==="23514" && reservation.error.message.includes("b2b_research_runs_requested_check")){
   return runBusinessResearch({...input,limit:250} as const);
 }
 if(reservation.error)return {ok:false as const,status:reservation.error.code==="23505"?409:503,error:reservation.error.code==="23505"?"Daily research run already reserved.":"Research database not ready."};
 try{
 const raw=await getBusinessListings({coordinate:market.coordinate,category:sector.id,limit:input.limit});
 const result=parseBusinessResearch(raw,market.id,sector.id,input.limit);
 const saved=await db.from("b2b_research_runs").update({status:"completed",result}).eq("research_day",input.day).eq("status","reserved").select("research_day").single();
 if(saved.error||!saved.data)return {ok:false as const,status:503,error:"Provider call completed; storage unavailable. Do not retry today."};
 return {ok:true as const,result};
 }catch{await db.from("b2b_research_runs").update({status:"failed"}).eq("research_day",input.day).eq("status","reserved");return {ok:false as const,status:502,error:"Provider response unavailable or unverified. Daily reservation retained; no automatic retry."};}
}
export async function getResearchAutomation(){
 const r=await supabaseAdmin().from("b2b_research_automation").select("enabled,updated_at").eq("id",1).single();
 if(r.error||!r.data)throw Error("Research automation not ready");
 return {enabled:r.data.enabled===true,updatedAt:r.data.updated_at};
}
