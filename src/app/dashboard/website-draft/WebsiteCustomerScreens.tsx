"use client";
import {useState} from "react";
import type {WebsitePaidCMSInput} from "@/lib/website-paid-cms";
type Product=WebsitePaidCMSInput["catalog"][number];
type View="catalog"|"cart"|"account"|"orders"|"booking"|"billing";
const card={background:"#fff",border:"1px solid #dde3e9",borderRadius:12,padding:20,color:"#18232f",minWidth:0} as const;
export function WebsiteCustomerScreens({brand,modules,catalog}:{brand:string;modules:string[];catalog:Product[]}){
 const has=(m:string)=>modules.includes(m);
 const screens:Array<{id:View;label:string}>= [
 ...(has("catalog")?[{id:"catalog" as const,label:"Mağaza"}]:[]),
 ...(has("catalog")&&has("orders")?[{id:"cart" as const,label:"Sepet"}]:[]),
 ...(has("accounts")?[{id:"account" as const,label:"Üye giriş / kayıt"}]:[]),
 ...(has("accounts")&&has("orders")?[{id:"orders" as const,label:"Siparişlerim"}]:[]),
 ...(has("booking")?[{id:"booking" as const,label:"Randevu"}]:[]),
 ...(has("accounts")||has("orders")?[{id:"billing" as const,label:"Ödeme durumu"}]:[])
 ];
 const [view,setView]=useState<View>(screens[0]?.id??"account"),[quantities,setQuantities]=useState<Record<string,number>>({});
 const selected=screens.some(s=>s.id===view)?view:screens[0]?.id;
 const products=catalog.filter(p=>p.visible),items=products.filter(p=>(quantities[p.sku]??0)>0);
 const currency=items[0]?.currency, mixed=items.some(p=>p.currency!==currency);
 const money=(minor:number,c:string)=>new Intl.NumberFormat("tr-TR",{style:"currency",currency:c}).format(minor/100);
 const total=items.reduce((n,p)=>n+p.price_minor*(quantities[p.sku]??0),0);
 const disabledField=(label:string,type="text")=><label style={{display:"grid",gap:5,marginBottom:12}}>{label}<input disabled type={type} placeholder="Kurulumdan sonra" style={{padding:10,border:"1px solid #ccd4dd",borderRadius:6,background:"#f5f7fa",color:"#344456"}}/></label>;
 const [accountMode,setAccountMode]=useState<"login"|"register"|"reset">("login");
 if(!screens.length)return null;
 return <section aria-label="Müşteri ekranları" style={{background:"#f0f3f7",color:"#18232f",borderRadius:12,overflow:"hidden",minHeight:460}}>
 <header style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:12,padding:"18px 24px",background:"#18232f",color:"#fff"}}><strong style={{fontSize:20}}>{brand}</strong><nav style={{display:"flex",gap:8,flexWrap:"wrap"}}>{screens.map(s=><button type="button" key={s.id} aria-pressed={selected===s.id} onClick={()=>setView(s.id)} style={{padding:"8px 12px",borderRadius:6,border:"1px solid #778493",background:selected===s.id?"#fff":"transparent",color:selected===s.id?"#18232f":"#fff"}}>{s.label}</button>)}</nav></header>
 <div style={{padding:"10px 24px",background:"#fef3ce",color:"#59470b",fontSize:13}}>Özel önizleme · Yalnızca satın alınmış modüller · Gerçek müşteri verisi, e-posta gönderimi veya tahsilat yapılmaz.</div>
 <div style={{padding:"clamp(14px,3vw,32px)",display:"grid",gap:16}}>
 {selected==="catalog"&&<><div><h2>Mağaza</h2><p>Kaydedilen görünür katalog ürünleri</p></div>{products.length===0?<div style={card}>Henüz görünür ürün eklenmedi. CMS alanından katalog oluşturun.</div>:<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,220px),1fr))",gap:14}}>{products.map(p=><article key={p.sku} style={card}><small>{p.sku}</small><h3>{p.name}</h3><p style={{overflowWrap:"anywhere"}}>{p.description}</p><strong>{money(p.price_minor,p.currency)}</strong><p>{p.stock>0?"Stok: "+p.stock:"Stokta yok"}</p>{has("orders")&&<button type="button" disabled={p.stock<=0||(quantities[p.sku]??0)>=Math.min(1000,p.stock)} onClick={()=>setQuantities(q=>({...q,[p.sku]:(q[p.sku]??0)+1}))}>Önizleme sepetine ekle ({quantities[p.sku]??0})</button>}</article>)}</div>}</>}
 {selected==="cart"&&<div style={card}><h2>Alışveriş sepeti</h2>{items.length===0?<p>Sepet boş. Mağaza önizlemesinden ürün ekleyin.</p>:<>{items.map(p=><div key={p.sku} style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap",padding:"12px 0",borderBottom:"1px solid #dde3e9"}}><strong style={{flex:1}}>{p.name}</strong><label>Adet <input aria-label={p.name+" adet"} type="number" min={0} max={Math.min(1000,p.stock)} value={quantities[p.sku]??0} onChange={e=>setQuantities(q=>({...q,[p.sku]:Math.min(Math.min(1000,p.stock),Math.max(0,Math.trunc(Number(e.target.value)||0)))}))} style={{width:65}}/></label><span>{money(p.price_minor*(quantities[p.sku]??0),p.currency)}</span></div>)}<h3>{mixed?"Aynı para birimindeki ürünleri seçin.":"Ürün ara toplamı: "+money(total,currency!)}</h3><p>Vergi, kargo ve gerçek ödeme tutarı hesaplanmaz.</p><button type="button" disabled>Talep gönder · kurulumdan sonra</button></>}<p><button type="button" onClick={()=>setView("catalog")}>Mağazaya dön</button></p></div>}
 {selected==="account"&&<div style={{...card,width:"min(100%,460px)",margin:"auto",boxSizing:"border-box"}}><h2>Müşteri hesabı</h2><div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:18}}>{([["login","Giriş"],["register","Kayıt"],["reset","Parola kurtarma"]] as const).map(([id,label])=><button key={id} type="button" aria-pressed={accountMode===id} onClick={()=>setAccountMode(id)}>{label}</button>)}</div>{accountMode==="login"?<>{disabledField("Kullanıcı adı")}{disabledField("Parola","password")}</>:accountMode==="register"?<>{disabledField("E-posta","email")}{disabledField("Doğrulama kodu")}{disabledField("Kullanıcı adı")}{disabledField("Parola","password")}</>:<>{disabledField("Kullanıcı adı")}{disabledField("Doğrulanmış e-posta","email")}{disabledField("Kurtarma kodu")}</>}<button type="button" disabled>{accountMode==="login"?"Giriş yap":accountMode==="register"?"Hesap oluştur":"Kurtarma iste"}</button><p>Davet veya yapılandırılmış e-posta doğrulaması kurulan sitede çalışır. Ücretli üyelik henüz aktif değildir.</p></div>}
 {selected==="orders"&&<div style={card}><h2>Siparişlerim</h2><p>Doğrulanmış kullanıcı hesabına bağlı yeni siparişler burada listelenir. Bu önizlemede gerçek sipariş bulunmaz.</p><div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse"}}><thead><tr>{["Sipariş","Tarih","Toplam","Durum"].map(x=><th key={x} style={{textAlign:"left",padding:12,borderBottom:"1px solid #dde3e9"}}>{x}</th>)}</tr></thead><tbody><tr><td colSpan={4} style={{padding:20,textAlign:"center"}}>Henüz sipariş yok</td></tr></tbody></table></div></div>}
 {selected==="booking"&&<div style={card}><h2>Randevu talebi</h2>{disabledField("Hizmet")}{disabledField("Tarih","date")}{disabledField("Saat","time")}<button type="button" disabled>Talep gönder</button><p>Uygun saatler ve kapasite, işletmenin kurulu sitesinde yönetilir.</p></div>}
 {selected==="billing"&&<div style={card}><h2>Ödeme ve abonelik</h2><p>Canlı tahsilat kapalı. İşletmenin kendi Stripe test hesabıyla, sentetik müşteri verisi kullanılarak ödeme ve aylık/yıllık abonelik denemeleri yapılabilir.</p>{has("accounts")&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:12}}>{["Aylık","Yıllık"].map(p=><article key={p} style={{...card,background:"#f8fafc"}}><h3>{p}</h3><p>Fiyat sağlayıcıda yapılandırılır</p><button type="button" disabled>Ödeme kapalı</button></article>)}</div>}</div>}
 </div></section>;
}
