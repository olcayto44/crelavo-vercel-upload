"use client";
import "./plan-cards.css";

import { useState } from "react";

type Cycle = "monthly" | "annual";
type Plan = {
  name: string; pill: string; monthlyPrice: string; annualPrice?: string; period?: string;
  monthlyPlan: string; annualPlan?: string; preview?: string; save?: string;
  features: string[]; popular?: boolean; cta: string; oneTime?: boolean;
};

const creditPlans: Plan[] = [
  { name: "Pro Credits", pill: "2,500 credits / mo", monthlyPrice: "$29", annualPrice: "$290", period: "/mo", monthlyPlan: "plan_ECfkkMySZHtIZ", annualPlan: "plan_A9zegHpbjxAfO", preview: "$5", save: "Save $58 vs monthly", cta: "Start preview", features: ["Monthly credit refill", "Studio production", "Dashboard delivery", "Cancel anytime in the customer portal"] },
  { name: "Business Credits", pill: "9,000 credits / mo", monthlyPrice: "$59", annualPrice: "$590", period: "/mo", monthlyPlan: "plan_DTxjYMeiRPBWz", annualPlan: "plan_R3OSfDLVHI9zi", preview: "$10", save: "Save $118 vs monthly", cta: "Start preview", features: ["Monthly credit refill", "Higher production volume", "Dashboard delivery", "Cancel anytime in the customer portal"] },
  { name: "Team Credits", pill: "12,000 credits / seat", monthlyPrice: "$130", annualPrice: "$1,300", period: "/mo", monthlyPlan: "plan_rkeOQU3gjmujh", annualPlan: "plan_jSBaM1LgMuaNL", preview: "$20", save: "Save $260 vs monthly", cta: "Start preview", features: ["Per-seat monthly refill", "Team production volume", "Dashboard delivery", "Cancel anytime in the customer portal"] },
  { name: "Ultra Credits", pill: "25,000 credits / mo", monthlyPrice: "$199", annualPrice: "$1,990", period: "/mo", monthlyPlan: "plan_UtIprGEXNEooK", annualPlan: "plan_apVKry7XkvOky", preview: "$15", save: "Save $398 vs monthly", cta: "Start preview", features: ["Highest monthly refill", "Heavy production volume", "Dashboard delivery", "Cancel anytime in the customer portal"] }
];

const packPlans: Plan[] = [
  { name: "Creator Pack", pill: "2,500 credits", monthlyPrice: "$25", monthlyPlan: "plan_Q0fJdHNnKGPd6", cta: "Buy pack", oneTime: true, features: ["2,500 credits after payment", "Studio production", "Dashboard delivery"] },
  { name: "Business Pack", pill: "7,000 credits", monthlyPrice: "$60", monthlyPlan: "plan_kkn9PeDilHc1q", cta: "Buy pack", oneTime: true, features: ["7,000 credits after payment", "Studio production", "Dashboard delivery"] }
];

const dronePlans: Plan[] = [
  { name: "Drone Location Video", pill: "2,600 credits", monthlyPrice: "$299", monthlyPlan: "plan_Sm0chNhnmVKBG", cta: "Checkout", oneTime: true, features: ["Location / coordinates", "Route / path plan", "Aerial scene direction", "Dashboard delivery"] },
  { name: "Satellite + Drone Story", pill: "6,800 credits", monthlyPrice: "$699", monthlyPlan: "plan_ENiXR71BMaqB2", cta: "Checkout", oneTime: true, features: ["Marked map / satellite area", "Satellite-view intro", "Flyover + landmark reveal", "Final delivery package"] }
];

const livePlans: Plan[] = [
  { name: "Starter Live Sales Agent", pill: "10h / month", monthlyPrice: "$249", annualPrice: "$2,490", period: "/mo", monthlyPlan: "plan_sw8N3lkTKH1N0", annualPlan: "plan_vDBBqvR8dpO9f", preview: "$25", save: "Save $498 vs monthly", cta: "Checkout", popular: true, features: ["1 live platform", "10h fair-use live hours", "Avatar host persona", "Voice / language setup"] },
  { name: "Pro Live Commerce Agent", pill: "40h / month", monthlyPrice: "$799", period: "/mo", monthlyPlan: "plan_7xBXQaBb9w0tw", preview: "$79", cta: "Checkout", features: ["Up to 3 live platforms", "40h fair-use live hours", "Voice / avatar direction", "Multilingual live prompts"] },
  { name: "Agency Autonomous Brand Agent", pill: "120h / month", monthlyPrice: "$2,499", period: "/mo", monthlyPlan: "plan_G2ZGmpykTfRIE", preview: "$119", cta: "Checkout", features: ["White-label brand agent", "120h fair-use live hours", "Catalog and FAQ logic", "Human fallback policy"] }
];

const growthPlans: Plan[] = [
  { name: "Starter Intelligence Agent", pill: "1 competitor", monthlyPrice: "$179", annualPrice: "$1,790", period: "/mo", monthlyPlan: "plan_FlOEa6urAuKEx", annualPlan: "plan_5l0pLPgYyV1Zu", preview: "$15", save: "Save $358 vs monthly", cta: "Start monthly preview", features: ["Weekly public web checks", "Basic ad / message review", "Weekly PDF report", "Dashboard file delivery"] },
  { name: "Growth Intelligence Agent", pill: "Up to 3 competitors", monthlyPrice: "$499", period: "/mo", monthlyPlan: "plan_BCGKWVCrRakWc", preview: "$29", cta: "Start monthly preview", popular: true, features: ["Daily price / page monitoring", "Public ad and landing signals", "Weekly CEO intelligence PDF", "Recommended campaign actions"] },
  { name: "Enterprise Intelligence Agent", pill: "5–10 competitors", monthlyPrice: "$1,999", period: "/mo", monthlyPlan: "plan_ZnbxWuOwrrFwh", preview: "$79", cta: "Start monthly preview", features: ["Hourly critical-page checks", "Slack / email opportunity alerts", "Executive PDF strategy report", "Agency / client workspace ready"] }
];

const trCopy: Record<string,string> = {
  "Pro Credits": "Pro Kredileri",
  "Business Credits": "Business Kredileri",
  "Team Credits": "Ekip Kredileri",
  "Ultra Credits": "Ultra Kredileri",
  "Creator Pack": "İçerik Üretici Paketi",
  "Business Pack": "İşletme Paketi",
  "Drone Location Video": "Drone Konum Videosu",
  "Satellite + Drone Story": "Uydu ve Drone Hikâyesi",
  "Starter Live Sales Agent": "Başlangıç Canlı Satış Asistanı",
  "Pro Live Commerce Agent": "Pro Canlı Ticaret Asistanı",
  "Agency Autonomous Brand Agent": "Ajans Marka Asistanı",
  "Starter Intelligence Agent": "Başlangıç Analiz Asistanı",
  "Growth Intelligence Agent": "Büyüme Analiz Asistanı",
  "Enterprise Intelligence Agent": "Kurumsal Analiz Asistanı",
  "Monthly credit refill": "Aylık kredi yenileme",
  "Studio production": "Stüdyo üretimi",
  "Dashboard delivery": "Panelden teslimat",
  "Cancel anytime in the customer portal": "Müşteri panelinden istediğiniz zaman iptal edin",
  "Higher production volume": "Daha yüksek üretim kapasitesi",
  "Per-seat monthly refill": "Kullanıcı başına aylık kredi yenileme",
  "Team production volume": "Ekip üretim kapasitesi",
  "Highest monthly refill": "En yüksek aylık kredi miktarı",
  "Heavy production volume": "Yoğun üretim kapasitesi",
  "2,500 credits after payment": "Ödeme sonrası 2.500 kredi",
  "7,000 credits after payment": "Ödeme sonrası 7.000 kredi",
  "Location / coordinates": "Konum ve koordinatlar",
  "Route / path plan": "Rota planı",
  "Aerial scene direction": "Havadan sahne yönetimi",
  "Marked map / satellite area": "İşaretli harita ve uydu alanı",
  "Satellite-view intro": "Uydu görünümüyle açılış",
  "Flyover + landmark reveal": "Üstten uçuş ve konum gösterimi",
  "Final delivery package": "Nihai teslim paketi",
  "1 live platform": "1 canlı yayın platformu",
  "10h fair-use live hours": "10 saat adil kullanım süresi",
  "Avatar host persona": "Avatar sunucu karakteri",
  "Voice / language setup": "Ses ve dil ayarları",
  "Up to 3 live platforms": "3 platforma kadar canlı yayın",
  "40h fair-use live hours": "40 saat adil kullanım süresi",
  "Voice / avatar direction": "Ses ve avatar yönlendirme",
  "Multilingual live prompts": "Çok dilli canlı komutlar",
  "White-label brand agent": "Markanıza özel asistan",
  "120h fair-use live hours": "120 saat adil kullanım süresi",
  "Catalog and FAQ logic": "Katalog ve SSS akışı",
  "Human fallback policy": "İnsan desteğine geçiş politikası",
  "Weekly public web checks": "Haftalık açık web kontrolleri",
  "Basic ad / message review": "Temel reklam ve mesaj incelemesi",
  "Weekly PDF report": "Haftalık PDF raporu",
  "Dashboard file delivery": "Panelden dosya teslimatı",
  "Daily price / page monitoring": "Günlük fiyat ve sayfa takibi",
  "Public ad and landing signals": "Herkese açık reklam ve açılış sayfası sinyalleri",
  "Weekly CEO intelligence PDF": "Haftalık yönetici analiz PDF raporu",
  "Recommended campaign actions": "Önerilen kampanya aksiyonları",
  "Hourly critical-page checks": "Saatlik kritik sayfa kontrolü",
  "Slack / email opportunity alerts": "Slack ve e-posta fırsat bildirimleri",
  "Executive PDF strategy report": "Yönetici strateji PDF raporu",
  "Agency / client workspace ready": "Ajans ve müşteri çalışma alanı",
  "Start preview": "Önizlemeyi başlat",
  "Buy pack": "Paketi satın al",
  "Checkout": "Ödemeye geç",
  "Start monthly preview": "Aylık önizlemeyi başlat",
  "Start yearly preview": "Yıllık önizlemeyi başlat"
};
const translate = (value:string,tr:boolean) => tr ? trCopy[value] || value : value;
function PlanCard({ plan, cycle, tr = false }: { plan: Plan; cycle: Cycle; tr?: boolean }) {
  const annualActive = cycle === "annual" && Boolean(plan.annualPlan) && !plan.oneTime;
  const planId = annualActive ? plan.annualPlan! : plan.monthlyPlan;
  const price = annualActive ? plan.annualPrice : plan.monthlyPrice;
  const cta = annualActive && plan.name.includes("Intelligence") ? "Start yearly preview" : plan.cta;
  return <article className={`clp-card${plan.popular ? " is-popular" : ""}`}>
    {plan.popular ? <span className="clp-pop">{tr ? "Popüler" : "Popular"}</span> : null}
    <span className="clp-pill">{tr ? plan.pill.replace(/(\d),(\d{3})/g,"$1.$2").replace("credits / mo","kredi / ay").replace("credits / seat","kredi / kullanıcı").replace("credits","kredi").replace(/(\d+)h /g,"$1 saat ").replace("month","ay").replace("Up to 3 competitors","3 rakibe kadar").replace("competitors","rakip").replace("competitor","rakip") : plan.pill}</span>
    <h3>{translate(plan.name,tr)}</h3>
    <div className="clp-price"><b>{price}</b><span>{annualActive ? (tr ? "/yıl" : "/yr") : tr && plan.period === "/mo" ? "/ay" : plan.period ?? ""}</span></div>
    <p className="clp-note">{plan.oneTime ? (tr ? "Tek seferlik · yenilenmez" : "One-time · no renewal") : tr ? `24 saat önizleme · bugün ${plan.preview}` : `24h preview · ${plan.preview} today`}</p>
    {annualActive && plan.save ? <p className="clp-save">{tr ? plan.save.replace("Save ","").replace(" vs monthly"," aylık ödemeye göre tasarruf") : plan.save}</p> : null}
    <ul>{plan.features.map((feature) => <li key={feature}>{translate(feature,tr)}</li>)}</ul>     <a className="clp-cta" href={`https://whop.com/checkout/${planId}`}>{translate(cta,tr)}</a>
  </article>;
}

function PlanSection({ id, title, subtitle, plans, columns, cycle, tr = false }: { id: string; title: string; subtitle: string; plans: Plan[]; columns: 2 | 3 | 4; cycle: Cycle; tr?: boolean }) {
  return <section className="clp-sec" id={id}>
    <h2>{title}</h2><p className="clp-sub">{subtitle}</p>
    <div className={`clp-grid clp-${columns}`}>{plans.map((plan) => <PlanCard key={plan.name} plan={plan} cycle={cycle} tr={tr} />)}</div>
  </section>;
}

export function PricingPageBody({locale = "en"}: {locale?: "en"|"tr"} = {}) {
  const tr = locale === "tr";
  const [cycle, setCycle] = useState<Cycle>("monthly");
  return <section id="clp" className="clp">

    <header className="clp-hero"><span className="clp-kicker">{tr ? "Fiyatlandırma" : "Pricing"}</span><h1>{tr ? "Üretiminize uygun paketi seçin." : "Choose the plan that fits your production."}</h1><p className="clp-lead">{tr ? "Aylık abonelikler, tek seferlik kredi paketleri ve yönetilen hizmetler. Fiyatlar USD cinsindendir." : "Monthly plans, one-time credit packs and managed services."}</p><nav className="clp-jump" aria-label="Pricing sections"><a href="#clp-credits">{tr ? "Krediler" : "Credits"}</a><a href="#clp-packs">{tr ? "Tek seferlik paketler" : "One-time packs"}</a><a href="#clp-drone">{tr ? "Drone" : "Drone"}</a><a href="#clp-live">{tr ? "Canlı satış" : "Live sales"}</a><a href="#clp-growth">{tr ? "Büyüme analizi" : "Growth intelligence"}</a></nav></header>
    <div className="clp-toggle-wrap"><div className="clp-toggle" role="group" aria-label="Billing cycle"><button type="button" onClick={() => setCycle("monthly")} aria-pressed={cycle === "monthly"}>{tr ? "Aylık" : "Monthly"}</button><button type="button" onClick={() => setCycle("annual")} aria-pressed={cycle === "annual"}>{tr ? "Yıllık" : "Annual"}</button></div></div>

        <article className="clp-card clp-intro"><span className="clp-pill">{tr ? "BAŞLANGIÇ" : "INTRO"}</span><h3>Pro</h3><div className="clp-price"><b>{cycle === "annual" ? "$99" : "$9.99"}</b><span>{cycle === "annual" ? (tr ? "/yıl" : "/yr") : (tr ? "/ay (24 saat sonra)" : "/mo after 24h")}</span></div><p className="clp-note">{tr ? "Ödeme kartı gerekir. Önizleme bitene kadar ödeme alınmaz." : "Card required. No charge until the preview ends."}</p><ul><li>{tr ? "24 saatlik önizleme" : "24-hour preview"}</li><li>{tr ? (cycle === "annual" ? "İptal edilmezse önizleme sonrası yıllık $99" : "İptal edilmezse önizleme sonrası aylık $9.99") : (cycle === "annual" ? "$99/year after the preview unless cancelled" : "$9.99/month after the preview unless cancelled")}</li><li>{tr ? (cycle === "annual" ? "Aylık ödemeye göre %17 tasarruf" : "Müşteri panelinden istediğiniz zaman iptal edin") : (cycle === "annual" ? "Save 17% vs monthly" : "Cancel anytime in the customer portal")}</li></ul><a className="clp-cta" href={cycle === "annual" ? "https://whop.com/checkout/plan_fiabRYr6uWY43" : "https://whop.com/checkout/ch_MTZtuBJl2OuZtL8/"}>{tr ? (cycle === "annual" ? "Pro başlat · $99/yıl" : "Pro başlat · $9.99/ay") : (cycle === "annual" ? "Start Pro · $99/yr" : "Start Pro · $9.99/mo")}</a></article>
    <PlanSection id="clp-credits" title={tr ? "Üretim kredileri" : "Production credits"} subtitle={tr ? "Aylık kredi yenileme. Bugün 24 saat önizleme; iptal edilmezse ardından belirtilen ücret alınır." : "Monthly refill. 24-hour preview today, then the listed price unless cancelled."} plans={creditPlans} columns={4} cycle={cycle} tr={tr} />
    <PlanSection id="clp-packs" title={tr ? "Tek seferlik kredi paketleri" : "One-time credit packs"} subtitle={tr ? "Krediler ödeme sonrası eklenir; otomatik yenileme yoktur." : "Credits added after payment. Does not renew."} plans={packPlans} columns={3} cycle={cycle} tr={tr} />
    <PlanSection id="clp-drone" title={tr ? "Drone / Uydu" : "Drone / Satellite"} subtitle={tr ? "Tek seferlik paketler. Krediler ödeme onayından sonra eklenir." : "One-time packs. Credits are added after payment confirmation."} plans={dronePlans} columns={2} cycle={cycle} tr={tr} />
    <PlanSection id="clp-live" title={tr ? "Canlı Satış Asistanları" : "Live Sales Agents"} subtitle={tr ? "Hizmet saatleri, üretim kredisi değildir. 24 saat önizleme, ardından aylık abonelik. Ek sağlayıcı/API kullanımı ayrıca ücretlendirilir." : "Service hours — not production credits. 24-hour preview, then monthly. Extra provider/API usage is billed separately."} plans={livePlans} columns={3} cycle={cycle} tr={tr} />
    <PlanSection id="clp-growth" title={tr ? "Büyüme Analizi" : "Growth Intelligence"} subtitle={tr ? "Aylık takip hizmeti; kredi yüklemesi değildir. Açık verilerden rakip analizi, panelde PDF raporları." : "Monthly monitoring service — not a credit top-up. Public-data competitor reports as dashboard PDFs."} plans={growthPlans} columns={3} cycle={cycle} tr={tr} />
  </section>;
}
