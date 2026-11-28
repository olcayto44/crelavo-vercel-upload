import {cookies} from "next/headers";
import {ADMIN_SESSION_COOKIE,getAdminSessionPayload,getExpectedAdminEmail} from "@/lib/admin-session";
import {checkOrdinaryProviders} from "@/lib/provider-readonly-audit";
export async function ProviderReadOnlyAudit(){
 const jar=await cookies(),owner=getExpectedAdminEmail(),session=getAdminSessionPayload(jar.get(ADMIN_SESSION_COOKIE)?.value);
 if(!owner||session?.email!==owner||process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_GIT_COMMIT_REF!=="feat/crelavo-premium-v3-20261128")return null;
 const rows=await checkOrdinaryProviders(process.env);
 return <section className="card admin-wide-card"><h2>API bağlantı denetimi (test)</h2><p>Yalnızca sabit sağlayıcı adreslerine salt okunur GET istekleri. Anahtar, hesap ayrıntısı ve ham yanıt gösterilmez. Kimlik doğrulaması üretim yetkisi anlamına gelmez.</p><div className="admin-table-wrap"><table className="table"><thead><tr><th>Sağlayıcı</th><th>Bu çalışma ortamı</th><th>Üretim onayı</th></tr></thead><tbody>{rows.map(r=><tr key={r.provider}><td>{r.provider}</td><td>{r.status==="AUTHENTICATED"?"Kimlik doğrulandı":r.status==="KEY_NOT_IN_RUNTIME"?"Bu ortamda anahtar yok":r.status==="CONFIGURED_ONLY"?"Yapılandırılmış; API testi bekliyor":r.status==="PRICE_ENDPOINT_OK"?"Fiyat uç noktası yanıtladı; hesap yetkisi doğrulanmadı":r.status==="CONFIG_INCOMPLETE"?"Eksik kimlik bilgisi":r.status}</td><td>Bu denetimde doğrulanmadı</td></tr>)}</tbody></table></div></section>;
}
