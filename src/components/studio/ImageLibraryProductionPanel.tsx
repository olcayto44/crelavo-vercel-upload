"use client";
import {useEffect,useRef,useState} from "react";
import {supabaseBrowser} from "@/lib/supabase";
type Ref={itemId:string;version:number;mediaId:string;kind:string;name:string};
type Quote={quoteHash:string;jobId:string;provider:string;model:string;credits:number;maximumProviderMicroUSD:number;dispatchEnabled:false;settlementReady:false};
type Approval={job_id:string;category:string;operation:string;state:string;approved_credits:number};
const operations=[["character_reference","Character reference"],["product_reference","Product structure reference"],["remove_background","Remove background"],["replace_background","Replace background"],["replace_object","Replace object"],["upscale","AI Upscale"]] as const;
export default function ImageLibraryProductionPanel({reference,category}:{reference:Ref;category:string}){
 const [operation,setOperation]=useState<string>(reference.kind==="character"?"character_reference":reference.kind==="object"?"product_reference":"remove_background"),[brief,setBrief]=useState(""),[search,setSearch]=useState(""),[aspect,setAspect]=useState("1:1"),[quote,setQuote]=useState<Quote|null>(null),[approved,setApproved]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[history,setHistory]=useState<Approval[]>([]);
 const request=useRef<Record<string,unknown>|null>(null),lock=useRef(false),active=useRef(true),epoch=useRef(0),owner=useRef<string|null>(null);
 useEffect(()=>{active.current=true;const {data:{subscription}}=supabaseBrowser().auth.onAuthStateChange((_event,session)=>{const next=session?.user.id||null;if(owner.current!==next){owner.current=next;epoch.current++;request.current=null;setQuote(null);setApproved(false);setHistory([]);setMessage("");}});return()=>{active.current=false;epoch.current++;subscription.unsubscribe();};},[]);
 function invalidate(){request.current=null;setQuote(null);setApproved(false);}
 async function action(mode:"quote"|"approve"|"history"){
  if(lock.current)return;lock.current=true;setBusy(true);const generation=epoch.current;
  try{
   const sb=supabaseBrowser(),auth=await sb.auth.getUser(),id=auth.data.user?.id,session=await sb.auth.getSession();
   if(auth.error||!id||owner.current!==id||session.data.session?.user.id!==id||epoch.current!==generation)throw Error("Verified session required.");
   const headers={Authorization:"Bearer "+session.data.session.access_token,"Content-Type":"application/json"};
   let body:Record<string,unknown>|undefined;
   if(mode==="quote"){invalidate();body={draft:{jobId:crypto.randomUUID(),category,title:reference.name.slice(0,160),brief:brief.trim()|| (operation==="remove_background"?"Remove background":operation==="upscale"?"Upscale image":""),aspect,count:1,autoResume:false},reference:{itemId:reference.itemId,version:reference.version,mediaId:reference.mediaId},operation,...(operation==="replace_object"?{search:search.trim()}:{})};}
   if(mode==="approve"){if(!quote||!request.current||approved)throw Error("Quote required.");body={...request.current,approval:{confirmed:true,quoteHash:quote.quoteHash,credits:quote.credits,maximumProviderMicroUSD:quote.maximumProviderMicroUSD}};}
   const response=await fetch("/api/studio/image-library-quote",{method:mode==="history"?"GET":"POST",headers,...(body?{body:JSON.stringify(body)}:{}),cache:"no-store",signal:AbortSignal.timeout(45000)});
   const data=await response.json();
   const latest=await sb.auth.getUser();
   if(!active.current||epoch.current!==generation||latest.error||latest.data.user?.id!==id)return;
   if(!response.ok||!data.ok)throw Error(data.code||"Request unavailable.");
   if(mode==="quote"){if(data.quote?.dispatchEnabled!==false||data.quote?.settlementReady!==false)throw Error("Unexpected quote.");request.current=body!;setQuote(data.quote);setMessage("Draft quote ready. No production or charge.");}
   if(mode==="approve"){if(data.dispatchEnabled!==false||data.charged!==false||data.creditsReserved!==false)throw Error("Unexpected approval.");setApproved(true);setMessage("Approval recorded for review. No credits reserved or spent.");}
   if(mode==="history")setHistory(Array.isArray(data.approvals)?data.approvals.filter((r:Approval)=>r.category===category):[]);
  }catch(e){if(active.current&&epoch.current===generation)setMessage(e instanceof Error?e.message:"Request unavailable.");}finally{lock.current=false;if(active.current)setBusy(false);}
 }
 return <section style={{border:"1px solid #594568",borderRadius:10,padding:10,display:"grid",gap:8,marginTop:8}} aria-busy={busy}><strong>AI image production · test approval</strong><small>Approved reference: {reference.name} · v{reference.version}. Quote and approval only. No paid generation.</small><fieldset disabled={busy} style={{display:"grid",gap:7,border:0,padding:0,minWidth:0}}><label>Operation<select value={operation} onChange={e=>{setOperation(e.target.value);invalidate();}}>{operations.filter(([k])=>k==="character_reference"?reference.kind==="character":k==="product_reference"?reference.kind==="object":true).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>Creative brief<textarea maxLength={1000} value={brief} onChange={e=>{setBrief(e.target.value);invalidate();}}/></label>{operation==="replace_object"&&<label>Object to replace<input maxLength={160} value={search} onChange={e=>{setSearch(e.target.value);invalidate();}}/></label>}<label>Aspect<select value={aspect} onChange={e=>{setAspect(e.target.value);invalidate();}}>{["1:1","16:9","9:16","4:3","3:2","2:3","3:4","21:9"].map(a=><option key={a}>{a}</option>)}</select></label><button type="button" onClick={()=>void action("quote")}>Review draft quote</button>{quote&&<><small>{quote.provider} · {quote.model} · {quote.credits} draft credits · cost ceiling USD {(quote.maximumProviderMicroUSD/1000000).toFixed(4)}</small><button type="button" disabled={approved} onClick={()=>void action("approve")}>{approved?"Approval recorded":"Confirm exact quote for review"}</button></>}<button type="button" onClick={()=>void action("history")}>Refresh approval history</button></fieldset>{history.map(r=><small key={r.job_id}>{r.operation} · {r.state} · {r.approved_credits} draft credits</small>)}<small role="status">{message}</small></section>;
}
