import { isAdminRequest } from "@/lib/admin-guard";
import { getPersistedLiveVisitorSnapshot } from "@/lib/live-visitors";
import { noStoreJson } from "@/lib/security";

export async function GET(request: Request) {
  if (!isAdminRequest(request)) return noStoreJson({ error: "Admin access required." }, { status: 403 });

  const snapshot=await getPersistedLiveVisitorSnapshot();
  if(!snapshot.verified) return noStoreJson({error:"Canlı trafik verisi doğrulanamadı."},{status:503});
  return noStoreJson(snapshot);
}
