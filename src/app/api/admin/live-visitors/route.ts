import { isAdminRequest } from "@/lib/admin-guard";
import { getPersistedLiveVisitorSnapshot } from "@/lib/live-visitors";
import { noStoreJson } from "@/lib/security";

export async function GET(request: Request) {
  if (!isAdminRequest(request)) return noStoreJson({ error: "Admin access required." }, { status: 403 });

  try{return noStoreJson(await getPersistedLiveVisitorSnapshot());}catch{return noStoreJson({error:"Live visitor data unavailable."},{status:503});}
}
