"use client";
import {useEffect,useState} from "react";
import {useAuth} from "@/components/auth/AuthProvider";
import Link from "next/link";
import {useWorkspaceLanguage} from "@/components/assistant-work/useWorkspaceLanguage";
import {setStoredLanguage,supportedLanguages} from "@/lib/i18n";
const languages=supportedLanguages.map(v=>[v.code,v.label]);
export function CustomerAccountSettings(){
 const {t}=useWorkspaceLanguage();const {user,signOut}=useAuth();const [language,setLanguage]=useState("en"),[saved,setSaved]=useState(false);
 useEffect(()=>{try{const v=localStorage.getItem("clipora_language");if(v&&languages.some(([id])=>id===v))setLanguage(v);}catch{}},[]);
 function save(){try{setStoredLanguage(language);setSaved(true);}catch{setSaved(false);}}
 return <><section className="card" style={{display:"grid",gap:10}}><h2>{t("Account")}</h2><p style={{overflowWrap:"anywhere"}}>{user?.email||"Account unavailable"}</p><p>{t("Use the same verified email for Whop purchases. For account email changes, contact support.")}</p><div style={{display:"flex",gap:10,flexWrap:"wrap"}}><button className="btn secondary" onClick={()=>void signOut()}>{t("Sign out")}</button><Link className="btn secondary" href="/dashboard/contact">{t("Account support")}</Link></div></section>
 <section className="card" style={{marginTop:16,display:"grid",gap:10}}><h2>{t("Studio language")}</h2><label>{t("Preferred language")}<select value={language} onChange={e=>{setLanguage(e.target.value);setSaved(false);}} style={{display:"block",width:"100%",marginTop:6}}>{languages.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><button className="btn" onClick={save}>{t("Save on this device")}</button>{saved&&<p role="status">{t("Studio preference saved on this browser.")}</p>}<small>{t("Language preference does not change your account security settings.")}</small></section>
 </>;
}
