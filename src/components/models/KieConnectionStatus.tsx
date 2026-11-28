import {estimatePoyoMagi} from "@/lib/model-poyo-task-contract";
import {KieTaskUsagePanel} from "./KieTaskUsagePanel";
import {estimateKieMagiDraft} from "@/lib/model-kie-task-contract";
import {cookies} from "next/headers";
import {ADMIN_SESSION_COOKIE,getAdminSessionPayload,getExpectedAdminEmail} from "@/lib/admin-session";
export async function KieConnectionStatus(){
 const jar=await cookies(),owner=getExpectedAdminEmail(),session=getAdminSessionPayload(jar.get(ADMIN_SESSION_COOKIE)?.value);
 if(!owner||session?.email!==owner)return null;
 if(process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_GIT_COMMIT_REF!=="feat/crelavo-premium-v3-20261128")return <section className="card admin-wide-card"><h2>Kie.ai bağlantısı</h2><p>Yalnızca entegrasyon test dalında etkin.</p></section>;
 const key=process.env.KIE_API_KEY?.trim();
 let status="API anahtarı tanımlı değil",balance:number|null=null;
 if(key){try{
 const r=await fetch("https://api.kie.ai/api/v1/chat/credit",{headers:{Authorization:"Bearer "+key,Accept:"application/json"},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)});
 if(!r.ok)status="HTTP bağlantısı reddedildi";
 else{const d=await r.json();if(d.code===200&&typeof d.data==="number"&&Number.isFinite(d.data)&&d.data>=0){status="API bağlantısı doğrulandı";balance=d.data}else status=d.code===401?"Anahtar reddedildi":"Sağlayıcı yanıtı doğrulanamadı"}
 }catch{status="Sağlayıcıya erişilemedi"}}
 return <><section className="card admin-wide-card"><h2>Kie.ai — sağlayıcı bakiyesi</h2><p>{status}</p>{balance!==null&&<p><strong>{new Intl.NumberFormat("tr-TR",{maximumFractionDigits:4}).format(balance)} Kie kredisi</strong></p>}<h3>MAGI-2 — onaysız maliyet tahmini</h3><p>28.11.2026 hesap ekranı baz alınmıştır; güncel tarifeyi ve fatura tutarını garanti etmez.</p><div className="admin-table-wrap"><table className="table"><thead><tr><th>Süre</th><th>Kie kredisi (tahmin)</th><th>USD (tahmin)</th></tr></thead><tbody>{[4,10,15,30].map(s=>{const q=estimateKieMagiDraft(s)!;return <tr key={s}><td>{s} sn</td><td>{q.milliKieCredits/1000}</td><td>${(q.microUsd/1000000).toFixed(3)}</td></tr>})}</tbody></table></div><p>Salt okunur bakiye sorgusu. Ücretli üretim kapalı; ticari izin ve maliyet mutabakatı gerekli.</p></section><PoyoConnectionStatus/><KieTaskUsagePanel/></>;
}

async function PoyoConnectionStatus(){
 const key=process.env.POYO_API_KEY?.trim();
 let balance:number|null=null,catalogVerified=false;
 if(key){
 const read=async(path:string,auth:boolean)=>{
 const r=await fetch("https://api.poyo.ai"+path,{method:"GET",headers:{Accept:"application/json",...(auth?{Authorization:"Bearer "+key}:{})},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)});
 if(!r.ok)return null;const d=await r.json();return d.code===200?d.data:null;
 };
 await Promise.all([
 read("/api/user/balance",true).then(d=>{if(typeof d?.credits_amount==="number"&&Number.isFinite(d.credits_amount)&&d.credits_amount>=0)balance=d.credits_amount}).catch(()=>{}),
 read("/v1/catalog/models/magi-2",false).then(d=>{catalogVerified=d?.model_id==="magi-2"&&d.status==="stable"&&d.billing?.credits_per_second===16&&d.input_schema?.properties?.duration?.minimum===4&&d.input_schema?.properties?.duration?.maximum===30}).catch(()=>{})
 ]);
 }
 return <section className="card admin-wide-card"><h2>PoYo.ai — MAGI-2 sağlayıcısı</h2><p>{!key?"API anahtarı tanımlı değil":balance===null?"Hesap bağlantısı doğrulanamadı":"API bağlantısı doğrulandı"}</p><p>Sağlayıcı bakiyesi: <strong>{balance===null?"Doğrulanmadı":Number(balance).toLocaleString("tr-TR")+" kredi"}</strong></p><p>MAGI-2 katalog kaydı: {catalogVerified?"Stable · 16 kredi/sn · 4–30 saniye":"Doğrulanamadı veya tarife değişti"}</p><div className="admin-table-wrap"><table className="table"><thead><tr><th>Süre</th><th>PoYo kredisi</th><th>Tahmini USD</th></tr></thead><tbody>{[4,5,10,30].map(s=>{const q=estimatePoyoMagi(s)!;return <tr key={s}><td>{s} sn</td><td>{q.providerCredits}</td><td>{catalogVerified?"$"+(q.estimatedMicroUsd/1000000).toFixed(2):"Güncel tarife gerekli"}</td></tr>})}</tbody></table></div><p>Hesaba özel model erişimi ve ticari kullanım izni doğrulanmadı. Üretim kapalı. Tablo 5 USD / 1000 kredi üzerinden tahmindir; sağlayıcı faturası değildir.</p></section>;
}
