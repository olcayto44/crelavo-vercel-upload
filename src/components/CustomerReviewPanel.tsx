"use client";
import {useEffect,useState,useRef} from "react";
import {supabaseBrowser} from "@/lib/supabase";
import {z} from "zod";
import {useDashboardLanguage} from "@/components/DashboardLanguage";
const resultSchema=z.object({ok:z.literal(true),eligible:z.array(z.object({source_kind:z.enum(["render","edit"]),source_id:z.string().uuid(),category:z.string(),completed_at:z.string()})).max(50),review:z.object({id:z.string().uuid(),status:z.string(),rating:z.number().int()}).nullable()});
type Data=z.infer<typeof resultSchema>;
export default function CustomerReviewPanel(){
 const {t}=useDashboardLanguage();
 const [data,setData]=useState<Data|null>(null),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[rating,setRating]=useState(0),[author,setAuthor]=useState(""),[text,setText]=useState(""),[consent,setConsent]=useState(false),[selected,setSelected]=useState("");
 const owner=useRef(""),lock=useRef(false),alive=useRef(true);
 async function request(method="GET",body?:unknown){
  const db=supabaseBrowser(),a=await db.auth.getUser(),u=a.data.user;
  if(a.error||!u?.id||!u.email_confirmed_at)throw Error("Sign in with a verified email.");
  if(owner.current&&owner.current!==u.id)throw Error("Session changed.");
  owner.current=u.id;
  const s=await db.auth.getSession();
  if(s.data.session?.user.id!==u.id||!s.data.session.access_token)throw Error("Session unavailable.");
  const r=await fetch("/api/customer-reviews",{method,headers:{Authorization:"Bearer "+s.data.session.access_token,...(body?{"Content-Type":"application/json"}:{})},body:body?JSON.stringify(body):undefined,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
  const after=await db.auth.getUser();if(after.error||after.data.user?.id!==u.id||!alive.current)throw Error("Session changed.");
  if(!r.ok)throw Error("Review unavailable. Refresh to check your status.");
  return r.json();
 }
 async function refresh(){const d=resultSchema.parse(await request());setData(d);setSelected(x=>d.eligible.some(a=>a.source_id===x)?x:d.eligible[0]?.source_id||"")}
 useEffect(()=>{alive.current=true;const db=supabaseBrowser();const sub=db.auth.onAuthStateChange((event)=>{if(event==="SIGNED_OUT"){owner.current="";setData(null);setAuthor("");setText("");setRating(0);setConsent(false)}});return()=>{alive.current=false;sub.data.subscription.unsubscribe()}},[]);
 async function run(f:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setMessage("");try{await f()}catch(e){if(alive.current)setMessage(e instanceof Error?e.message:"Review unavailable.")}finally{lock.current=false;if(alive.current)setBusy(false)}}
 const job=data?.eligible.find(x=>x.source_id===selected);
 return <article className="cdx-card" style={{display:"grid",gap:12}}><h2>{t("Review Crelavo Studio")}</h2><p>{t("Share your honest experience after a verified completed production. One review per customer; all ratings are welcome. No reward is offered.")}</p>
 <button type="button" className="cdx-btn-ghost" disabled={busy} onClick={()=>void run(refresh)}>{t("Check completed productions")}</button>
 {data?.review?<><p>{t("Your review:")} {data.review.rating}/5 · {data.review.status}</p>{data.review.status!=="withdrawn"&&<button type="button" disabled={busy} onClick={()=>{if(window.confirm(t("Withdraw your public review?")))void run(async()=>{await request("DELETE");await refresh();setMessage("Review withdrawn.")})}}>{t("Withdraw review")}</button>}</>:data&&data.eligible.length===0?<p>{t("No verified completed production is eligible yet.")}</p>:job?<form style={{display:"grid",gap:10}} onSubmit={e=>{e.preventDefault();if(!consent||rating<1)return;void run(async()=>{await request("POST",{kind:job.source_kind,source:job.source_id,rating,author,text,consent:true});await refresh();setMessage("Review submitted for authenticity, privacy and spam checks.")})}}>
 <label>{t("Completed production")}<select value={selected} onChange={e=>setSelected(e.target.value)} disabled={busy}>{data?.eligible.map(a=><option key={a.source_id} value={a.source_id}>{a.category.replaceAll("_"," ")} · {a.completed_at.slice(0,10)}</option>)}</select></label>
 <fieldset><legend>{t("Your rating")}</legend>{[1,2,3,4,5].map(n=><label key={n} style={{marginRight:10}}><input type="radio" name="customer-rating" required value={n} checked={rating===n} onChange={()=>setRating(n)}/>{n} ★</label>)}</fieldset>
 <label>{t("Public display name")}<input required minLength={2} maxLength={60} value={author} onChange={e=>setAuthor(e.target.value)} placeholder={t("Name or initials")}/></label>
 <label>{t("Your review (optional)")}<textarea maxLength={1000} rows={4} value={text} onChange={e=>setText(e.target.value)} placeholder={t("What worked well? What should improve?")}/></label>
 <label><input type="checkbox" required checked={consent} onChange={e=>setConsent(e.target.checked)}/> {t("I agree to publish my chosen display name, rating and review on Crelavo and in search results. Do not include private information.")}</label>
 <button type="submit" className="cdx-btn" disabled={busy||rating===0||!consent||author.trim().length<2}>{t("Submit review")}</button></form>:null}
 <p role="status">{t(message)}</p></article>
}
