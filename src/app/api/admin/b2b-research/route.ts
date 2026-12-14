import {requireAdminPermission} from "@/lib/admin-guard";
import {supabaseAdmin} from "@/lib/supabase";
import {b2bMarkets,b2bSectors,parseBusinessResearch} from "@/lib/b2b-research";
import {getBusinessListings} from "@/lib/providers/dataforseo";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=60;
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
async function owner(req:Request){const access=await requireAdminPermission(req,"owner");if(!access.ok)return access.response;if(access.context.source!=="env-session")return reply({error:"Owner browser session required"},403);return null;}
function day(){return new Date(Date.now()+3*3600000).toISOString().slice(0,10);}
export async function GET(req:Request){
 const denied=await owner(req);if(denied)return denied;
 try{const {data,error}=await supabaseAdmin().from("b2b_research_runs").select("research_day,market,sector,requested,status,result,created_at").order("research_day",{ascending:false}).limit(30);
 if(error)return reply({error:"Research database not ready."},503);
 return reply({runs:data??[],dailyLimit:250,day:day(),sendingEnabled:false});
 }catch{return reply({error:"Research database unavailable."},503);}
}
export async function POST(req:Request){
 const denied=await owner(req);if(denied)return denied;
 if(process.env.VERCEL_ENV!=="production"||new URL(req.url).origin!=="https://www.crelavo.com"||req.headers.get("origin")!=="https://www.crelavo.com")return reply({error:"Production owner session required."},403);
 const raw=await req.text();if(raw.length>2048)return reply({error:"Request too large"},413);
 let input:Record<string,unknown>;try{input=JSON.parse(raw)}catch{return reply({error:"Invalid request"},400)}
 if(!input||input.confirmProviderCost!==true)return reply({error:"Explicit provider cost confirmation required."},400);
 const market=b2bMarkets.find(m=>m.id===input.market),sector=b2bSectors.find(s=>s.id===input.sector),limit=input.limit;
 if(!market||!sector||(limit!==25&&limit!==250))return reply({error:"Unsupported research selection."},400);
 const today=day();
 try{const db=supabaseAdmin();const reservation=await db.from("b2b_research_runs").insert({research_day:today,market:market.id,sector:sector.id,requested:limit,status:"reserved"});
 if(reservation.error)return reply({error:reservation.error.code==="23505"?"Daily research run already reserved.":"Research database not ready."},reservation.error.code==="23505"?409:503);
 try{const raw=await getBusinessListings({coordinate:market.coordinate,category:sector.id,limit});const result=parseBusinessResearch(raw,market.id,sector.id,limit);
 const saved=await db.from("b2b_research_runs").update({status:"completed",result}).eq("research_day",today).eq("status","reserved");
 if(saved.error)return reply({error:"Provider call completed; storage unavailable. Do not retry today."},503);
 return reply({result,sendingEnabled:false});}catch{await db.from("b2b_research_runs").update({status:"failed"}).eq("research_day",today).eq("status","reserved");return reply({error:"Provider response unavailable or unverified. Daily reservation retained; no automatic retry."},502);}
 }catch{return reply({error:"Research unavailable."},503);}
}
