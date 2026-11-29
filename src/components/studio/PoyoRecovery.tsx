"use client";
import {useEffect,useMemo,useState} from "react";
import {createClient} from "@supabase/supabase-js";
export default function PoyoRecovery({databaseUrl,publishableKey}:{databaseUrl:string;publishableKey:string}){
 const db=useMemo(()=>createClient(databaseUrl,publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:true,flowType:"implicit",storageKey:"crelavo-poyo-recovery"}}),[databaseUrl,publishableKey]);
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[confirm,setConfirm]=useState(""),[token,setToken]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 useEffect(()=>{
  let active=true;
  const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{
   if(!active||event!=="PASSWORD_RECOVERY"||!session)return;
   const access=session.access_token;
   void fetch("/api/studio/poyo-magi-canary",{headers:{Authorization:"Bearer "+access},cache:"no-store",redirect:"error"}).then(async r=>{
    if(!active)return;
    if(!r.ok){setMessage("Test hesabı doğrulanamadı.");return;}
    setToken(access);setMessage("E-posta doğrulandı. Yeni test parolanızı belirleyin.");
   }).catch(()=>{if(active)setMessage("Doğrulama başarısız. Yeni bağlantı isteyin.");});
  });
  return ()=>{active=false;subscription.unsubscribe()};
 },[db]);
 async function send(){
  if(busy)return;setBusy(true);setMessage("");
  try{
   const r=await db.auth.resetPasswordForEmail(email.trim(),{redirectTo:window.location.origin+"/studio-poyo-canary/recovery"});
   if(r.error)throw Error("recovery");
   setMessage("Adres uygun ise parola sıfırlama e-postası gönderildi. Gelen kutunuzu ve spam klasörünüzü kontrol edin.");
  }catch{setMessage("E-posta gönderilemedi. Test projesinin e-posta ve yönlendirme ayarlarını kontrol edin.");}finally{setBusy(false)}
 }
 async function update(){
  if(busy||!token||password!==confirm||password.length<12)return;
  setBusy(true);setMessage("");
  try{
   const check=await fetch("/api/studio/poyo-magi-canary",{headers:{Authorization:"Bearer "+token},cache:"no-store",redirect:"error"});
   if(!check.ok)throw Error("owner");
   const r=await db.auth.updateUser({password});if(r.error){if(r.error.code==="same_password"){setMessage("Yeni parola eski parolayla aynı olamaz. Farklı bir parola belirleyip tekrar deneyin.");return;}if(r.error.code==="weak_password"){setMessage("Daha güçlü bir parola belirleyin.");return;}throw Error("update");}
   await db.auth.signOut({scope:"local"});setToken("");setPassword("");setConfirm("");
   setMessage("Test hesabının parolası değiştirildi. Üretim ekranına dönüp giriş yapabilirsiniz.");
  }catch{setMessage("Parola güncellenemedi. Yeni bir sıfırlama bağlantısı isteyin.");}finally{setBusy(false)}
 }
 return <main className="cr-premium" style={{maxWidth:520,margin:"auto",padding:"40px 20px",display:"grid",gap:16}}>
 <h1>MAGI-2 test hesabı — parola sıfırlama</h1><p>Bu işlem yalnızca ayrı Crelavo test projesini etkiler.</p>
 {token?<form onSubmit={e=>{e.preventDefault();void update()}} style={{display:"grid",gap:12}}><label>Yeni parola<input type="password" required minLength={12} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/></label><label>Yeni parolayı tekrar girin<input type="password" required minLength={12} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)}/></label><button className="cr-action" disabled={busy||password.length<12||password!==confirm}>Test parolasını değiştir</button></form>:<form onSubmit={e=>{e.preventDefault();void send()}} style={{display:"grid",gap:12}}><label>Test hesabı e-posta<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><button className="cr-action" disabled={busy}>Sıfırlama e-postası gönder</button></form>}
 {message&&<p role="status">{message}</p>}<a href="/studio-poyo-canary">Test giriş ekranına dön</a></main>;
}
