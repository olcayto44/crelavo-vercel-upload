import {NextRequest,NextResponse} from "next/server";
import {supabaseAdmin,bearerTokenFromRequest} from "@/lib/supabase";
import {spacePaidActions,quoteSpaceAction,type SpacePaidAction} from "@/lib/space-design-billing";
export const dynamic="force-dynamic";
export async function GET(req:NextRequest){
 const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
 const token=bearerTokenFromRequest(req);
 if(!token)return reply({error:"unauthorized"},401);
 const db=supabaseAdmin();
 const auth=await db.auth.getUser(token);
 const user=auth.data.user;
 if(auth.error||!user?.email_confirmed_at)return reply({error:"unauthorized"},401);
 const action=req.nextUrl.searchParams.get("action") as SpacePaidAction;
 if(!spacePaidActions.includes(action))return reply({error:"invalid_action"},400);
 const pages=action==="presentation"?Number(req.nextUrl.searchParams.get("pages")??"1"):1;
 if(!Number.isSafeInteger(pages)||pages<1||pages>24)return reply({error:"invalid_pages"},400);
 const [tariff,wallet]=await Promise.all([db.from("space_design_tariffs").select("credits,enabled").eq("action",action).maybeSingle(),db.from("credit_balances").select("balance,reserved").eq("user_id",user.id).maybeSingle()]);
 if(tariff.error||wallet.error)return reply({error:"quote_unavailable"},503);
 if(!tariff.data?.enabled)return reply({action,availableForPurchase:false,dispatchEnabled:false},503);
 const balance=wallet.data?.balance??0,reserved=wallet.data?.reserved??0;
 if(!Number.isSafeInteger(balance)||!Number.isSafeInteger(reserved)||reserved<0||balance<reserved)return reply({error:"wallet_review"},409);
 const credits=tariff.data.credits*pages;
 if(!Number.isSafeInteger(credits)||credits<1||credits>2147483647)return reply({error:"invalid_tariff"},503);
 return reply({...quoteSpaceAction(action,{[action]:credits},balance-reserved),pages,availableForPurchase:false});
}
// Read-only quote. No charge or production until the commercial activation gate is reviewed.
