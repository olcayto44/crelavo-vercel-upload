"use client";
import {useEffect,useRef,useState,type PointerEvent} from "react";
import {supabaseBrowser} from "@/lib/supabase";
type Ref={itemId:string;mediaId:string;version:number;name:string};
type Point={x:number;y:number};
type Stroke={radius:number;points:Point[]};
type Preview={url:string;width:number;height:number;sourceSha256:string};
export default function ImageReferenceMaskEditor({reference,category}:{reference:Ref;category:string}){
 const [preview,setPreview]=useState<Preview|null>(null),[strokes,setStrokes]=useState<Stroke[]>([]),[radius,setRadius]=useState(.025),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[proof,setProof]=useState<{selectedPixels:number;totalPixels:number;maskSha256:string}|null>(null);
 const [savedPreparation,setSavedPreparation]=useState<string|null>(null);
 const [maskOperation,setMaskOperation]=useState("erase_object"),[maskBrief,setMaskBrief]=useState(""),[maskQuote,setMaskQuote]=useState<{quoteHash:string;credits:number;maximumProviderMicroUSD:number;model:string;holdAvailable:boolean}|null>(null);
 const [heldJob,setHeldJob]=useState<string|null>(null);
 const [heldRows,setHeldRows]=useState<{id:string;operation:string;category:string;credits:number}[]>([]);
 const [savedRows,setSavedRows]=useState<{id:string;state:string;width:number;height:number;createdAt:string}[]>([]),[chosen,setChosen]=useState("");
 const owner=useRef<string|null>(null),generation=useRef(0),active=useRef(true),lock=useRef(false),url=useRef<string|null>(null),current=useRef<Stroke[]>([]),pointer=useRef<number|null>(null);
 function reset(){pointer.current=null;current.current=[];setStrokes([]);setProof(null);setSavedPreparation(null);setMaskQuote(null);setHeldJob(null);}
 function clearPreview(){if(url.current)URL.revokeObjectURL(url.current);url.current=null;setPreview(null);reset();}
 useEffect(()=>{active.current=true;const {data:{subscription}}=supabaseBrowser().auth.onAuthStateChange((_event,session)=>{const next=session?.user.id||null;if(owner.current!==next){owner.current=next;generation.current++;clearPreview();setSavedRows([]);setHeldRows([]);setChosen("");setMessage("");}});return()=>{active.current=false;generation.current++;subscription.unsubscribe();if(url.current)URL.revokeObjectURL(url.current);url.current=null;};},[]);
 async function run(mode:"load"|"verify"|"save"|"list"|"open"|"quote"|"hold"|"jobs"|"review"|"provider",jobId?:string){
  if(lock.current||pointer.current!==null)return;lock.current=true;setBusy(true);const epoch=generation.current;
  try{
   const sb=supabaseBrowser(),auth=await sb.auth.getUser(),uid=auth.data.user?.id,session=await sb.auth.getSession();
   if(auth.error||!uid||owner.current!==uid||session.data.session?.user.id!==uid)throw Error("Verified session required.");
   const headers={Authorization:"Bearer "+session.data.session.access_token,"Content-Type":"application/json"},options={headers,cache:"no-store" as const,signal:AbortSignal.timeout(45000)};
   const selection={item:reference.itemId,media:reference.mediaId,version:reference.version};
   const valid=async()=>{const latest=await sb.auth.getUser();return active.current&&generation.current===epoch&&owner.current===uid&&!latest.error&&latest.data.user?.id===uid;};
   if(mode==="provider"){
    const res=await fetch("/api/studio/image-library?providerPreflight=1",options),data=await res.json();
    if(!await valid())return;
    if(!res.ok||!data.ok||data.dispatchEnabled!==false||data.charged!==false||data.providerPreflight?.actualCostVerified!==false)throw Error(data.code||"Provider preflight unavailable.");
    setMessage("Provider connection: "+String(data.providerPreflight.state)+" · one-edit balance check "+(data.providerPreflight.sufficientForOneEdit?"sufficient":"not confirmed")+". Actual billing remains unverified.");return;
   }
   if(mode==="jobs"||mode==="review"){
    const query=new URLSearchParams({item:selection.item,media:selection.media,version:String(selection.version),...(mode==="jobs"?{heldJobs:"1"}:{heldJobId:jobId||""})});
    const res=await fetch("/api/studio/image-library?"+query,options),data=await res.json();
    if(!await valid())return;
    if(!res.ok||!data.ok)throw Error(data.code||"Review unavailable.");
    if(mode==="jobs"){if(data.dispatchEnabled!==false||!Array.isArray(data.jobs))throw Error("Unexpected job history.");setHeldRows(data.jobs.filter((j:{category:string})=>j.category===category));setMessage("Held job history refreshed.");}
    else{const v=data.review;if(v?.dispatchEnabled!==false||v.settlementReady!==false||v.deliveryEnabled!==false)throw Error("Unexpected review state.");setMessage("Review: "+String(v.state)+". No charge or delivery authorized.");}
    return;
   }
   if(mode==="quote"||mode==="hold"){
    if(!savedPreparation||!proof)throw Error("Save the validated mask first.");
    if(mode==="hold"&&(!maskQuote?.holdAvailable||heldJob||!window.confirm("Record this exact draft for review? No credits will be reserved or charged.")))return;
    if(mode==="quote"){setMaskQuote(null);setHeldJob(null);}
    const res=await fetch("/api/studio/image-library",{...options,method:"POST",body:JSON.stringify({...selection,preparationId:savedPreparation,draft:{category,operation:maskOperation,brief:maskOperation==="inpaint"?maskBrief.trim():""},...(mode==="hold"&&maskQuote?{hold:{confirmed:true,quoteHash:maskQuote.quoteHash,credits:maskQuote.credits,maximumProviderMicroUSD:maskQuote.maximumProviderMicroUSD}}:{})})}),data=await res.json();
    if(!await valid())return;
    if(mode==="hold"){if(!res.ok||!data.ok||data.job?.quoteHash!==maskQuote?.quoteHash||data.job?.state!=="held_review"||data.dispatchEnabled!==false||data.creditsReserved!==false||data.charged!==false)throw Error(data.code||"Held job unavailable.");setHeldJob(data.job.id);setMessage("Masked job recorded for review. No credits reserved or charged.");return;}
    if(!res.ok||!data.ok||data.quote?.preparationId!==savedPreparation||data.quote?.dispatchEnabled!==false||data.quote?.approvalEnabled!==false||data.quote?.settlementReady!==false)throw Error(data.code||"Masked draft quote unavailable.");
    setMaskQuote(data.quote);setMessage("Draft estimate only. Full-resolution provider compatibility and actual billing are not verified.");return;
   }
   if(mode==="list"){
    const query=new URLSearchParams({item:selection.item,media:selection.media,version:String(selection.version),saved:"1"});
    const res=await fetch("/api/studio/image-library?"+query,options),data=await res.json();
    if(!await valid())return;
    if(!res.ok||!data.ok||data.dispatchEnabled!==false||!Array.isArray(data.preparations))throw Error("Saved preparations unavailable.");
    setSavedRows(data.preparations);setMessage("Saved preparations refreshed.");return;
   }
   if(mode==="load"||mode==="open"){
    const query=new URLSearchParams({item:selection.item,media:selection.media,version:String(selection.version)});
    const check=await fetch("/api/studio/image-library?"+query+"&proof=1",options),data=await check.json();
    if(!check.ok||!data.ok||data.dispatchEnabled!==false||!Number.isInteger(data.proof?.width)||!Number.isInteger(data.proof?.height)||data.proof.width<1||data.proof.height<1||data.proof.width>4096||data.proof.height>4096)throw Error("Source preparation unavailable.");
    const res=await fetch("/api/studio/image-library?"+query,options),mime=res.headers.get("content-type")||"";
    if(!res.ok||!res.body||!["image/png","image/jpeg","image/webp"].includes(mime))throw Error("Source unavailable.");
    const reader=res.body.getReader(),parts:Uint8Array<ArrayBuffer>[]=[];let bytes=0;
    try{for(;;){const p=await reader.read();if(p.done)break;bytes+=p.value.length;if(bytes>25000000)throw Error("Source too large");parts.push(new Uint8Array(p.value));}}finally{await reader.cancel().catch(()=>{});}
    const blob=new Blob(parts,{type:mime}),hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer())),v=>v.toString(16).padStart(2,"0")).join("");
    if(hash!==data.proof.sourceSha256)throw Error("Source bytes changed.");
    const bitmap=await createImageBitmap(blob);
    try{if(bitmap.width!==data.proof.width||bitmap.height!==data.proof.height)throw Error("Source geometry changed.");}finally{bitmap.close();}
    let saved:null|{id:string;strokes:Stroke[];selectedPixels:number;totalPixels:number;maskSha256:string}=null;
    if(mode==="open"){
     if(!chosen)throw Error("Select a saved preparation.");
     if(preview&&current.current.length&&!window.confirm("Replace the current selection with the saved mask?"))return;
     const reopened=await fetch("/api/studio/image-library?"+query+"&preparationId="+encodeURIComponent(chosen),options),result=await reopened.json(),p=result.preparation;
     if(!reopened.ok||!result.ok||result.dispatchEnabled!==false||p?.id!==chosen||p.sourceSha256!==hash||p.width!==data.proof.width||p.height!==data.proof.height||!Array.isArray(p.strokes))throw Error("Saved preparation could not be verified.");
     saved=p;
    }
    if(!await valid())return;clearPreview();const src=URL.createObjectURL(blob);url.current=src;setPreview({url:src,width:data.proof.width,height:data.proof.height,sourceSha256:hash});
    if(saved){current.current=saved.strokes;setStrokes(saved.strokes);setProof({selectedPixels:saved.selectedPixels,totalPixels:saved.totalPixels,maskSha256:saved.maskSha256});setSavedPreparation(saved.id);setMessage("Saved source and mask reopened and verified.");}
    else setMessage("Paint the area to edit. Selection only; no AI production.");
   }else{
    if(!preview||!current.current.length)throw Error("Paint a selection first.");
    if(mode==="save"&&(!proof||savedPreparation||!window.confirm("Save this exact source and mask to private test storage?")))return;
    if(mode==="verify"){setProof(null);setSavedPreparation(null);setMaskQuote(null);setHeldJob(null);}
    const res=await fetch("/api/studio/image-library",{...options,method:"POST",body:JSON.stringify({...selection,strokes:current.current,...(mode==="save"&&proof?{save:{confirmed:true,sourceSha256:preview.sourceSha256,maskSha256:proof.maskSha256}}:{})})}),data=await res.json();
    if(!await valid())return;
    if(mode==="save"){if(!res.ok||!data.ok||data.dispatchEnabled!==false||data.preparation?.state!=="prepared")throw Error(data.code||"Private preparation save unavailable.");setSavedPreparation(data.preparation.id);setMessage("Verified private source and mask saved. No paid production.");return;}
    if(!res.ok||!data.ok||data.dispatchEnabled!==false||data.providerCompatible!==false||data.maskProof?.width!==preview.width||data.maskProof?.height!==preview.height||data.proof?.sourceSha256!==preview.sourceSha256)throw Error("Mask could not be verified.");
    setProof(data.maskProof);setMessage("Full-resolution mask validated. No production, charge or upload to a provider.");
   }
  }catch(e){if(active.current&&generation.current===epoch)setMessage(e instanceof Error?e.message:"Mask unavailable.");}finally{lock.current=false;if(active.current)setBusy(false);}
 }
 function point(e:PointerEvent<SVGSVGElement>):Point{const r=e.currentTarget.getBoundingClientRect();const clamp=(v:number)=>Math.round(Math.max(0,Math.min(1,v))*10000)/10000;return{x:clamp((e.clientX-r.left)/Math.max(1,r.width)),y:clamp((e.clientY-r.top)/Math.max(1,r.height))};}
 function down(e:PointerEvent<SVGSVGElement>){if(busy||lock.current||pointer.current!==null||e.button!==0||current.current.length>=32||current.current.reduce((n,s)=>n+s.points.length,0)>=1024)return;e.preventDefault();pointer.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);current.current=[...current.current,{radius,points:[point(e)]}];setStrokes(current.current);setProof(null);setSavedPreparation(null);setMaskQuote(null);setHeldJob(null);}
 function move(e:PointerEvent<SVGSVGElement>){if(pointer.current!==e.pointerId||!current.current.length)return;const last=current.current[current.current.length-1],p=point(e),prev=last.points[last.points.length-1];if(last.points.length>=128||current.current.reduce((n,s)=>n+s.points.length,0)>=1024||Math.hypot(p.x-prev.x,p.y-prev.y)<.002)return;current.current=[...current.current.slice(0,-1),{...last,points:[...last.points,p]}];setStrokes(current.current);}
 function end(e:PointerEvent<SVGSVGElement>){if(pointer.current===e.pointerId){pointer.current=null;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}}
 return <section style={{display:"grid",gap:8,borderTop:"1px solid #594568",paddingTop:10}}><strong>Mask selection · test preparation</strong><small>Choose an area for object removal or inpainting. The mask is not yet attached to a paid production quote.</small><button type="button" disabled={busy} onClick={()=>void run("load")}>Load reference for mask</button><div style={{display:"flex",flexWrap:"wrap",gap:6}}><button type="button" disabled={busy} onClick={()=>void run("list")}>Refresh saved masks</button><select aria-label="Saved masks" disabled={busy} value={chosen} onChange={e=>setChosen(e.target.value)}><option value="">Select saved preparation</option>{savedRows.map(r=><option key={r.id} value={r.id} disabled={r.state!=="prepared"}>{r.width} × {r.height} · {r.state} · {new Date(r.createdAt).toLocaleString()}</option>)}</select><button type="button" disabled={busy||!chosen} onClick={()=>void run("open")}>Reopen mask</button></div>{preview&&<><label>Brush radius <input type="range" min={.005} max={.12} step={.005} value={radius} disabled={busy} onChange={e=>setRadius(Number(e.target.value))}/></label><div style={{position:"relative",width:"100%",maxWidth:720,aspectRatio:preview.width+"/"+preview.height,background:"#222"}}><img src={preview.url} alt={reference.name} draggable={false} style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"fill",pointerEvents:"none"}}/><svg viewBox={`0 0 ${preview.width} ${preview.height}`} aria-label="Paint mask with mouse or touch" style={{position:"absolute",inset:0,width:"100%",height:"100%",touchAction:"none",cursor:"crosshair"}} onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}><g opacity={.55}>{strokes.map((s,i)=>{const r=s.radius*Math.min(preview.width,preview.height);return s.points.length===1?<circle key={i} cx={s.points[0].x*preview.width} cy={s.points[0].y*preview.height} r={r} fill="#ff497c"/>:<polyline key={i} points={s.points.map(p=>p.x*preview.width+","+p.y*preview.height).join(" ")} stroke="#ff497c" strokeWidth={2*r} fill="none" strokeLinecap="round" strokeLinejoin="round"/>;})}</g></svg></div><div style={{display:"flex",flexWrap:"wrap",gap:8}}><button type="button" disabled={busy||!strokes.length} onClick={()=>{if(pointer.current!==null)return;current.current=current.current.slice(0,-1);setStrokes(current.current);setProof(null);setSavedPreparation(null);setMaskQuote(null);setHeldJob(null);}}>Undo brush stroke</button><button type="button" disabled={busy} onClick={reset}>Clear selection</button><button type="button" disabled={busy||!strokes.length} onClick={()=>void run("verify")}>Validate full-resolution mask</button></div><small>{strokes.length}/32 strokes · {strokes.reduce((n,s)=>n+s.points.length,0)}/1024 points</small>{proof&&<><small>Selected area: {(100*proof.selectedPixels/proof.totalPixels).toFixed(2)}% · {preview.width} × {preview.height} mask verified</small><button type="button" disabled={busy||!!savedPreparation} onClick={()=>void run("save")}>{savedPreparation?"Private preparation saved":"Save verified source + mask (test)"}</button>{savedPreparation&&<div style={{display:"grid",gap:6}}><small>Preparation ID: {savedPreparation}</small><label>Masked operation<select disabled={busy} value={maskOperation} onChange={e=>{setMaskOperation(e.target.value);setMaskQuote(null);setHeldJob(null);}}><option value="erase_object">Remove selected object</option><option value="inpaint">Replace or add in selected area</option></select></label>{maskOperation==="inpaint"&&<label>Describe replacement<textarea disabled={busy} maxLength={1000} value={maskBrief} onChange={e=>{setMaskBrief(e.target.value);setMaskQuote(null);setHeldJob(null);}}/></label>}<button type="button" disabled={busy} onClick={()=>void run("quote")}>Review masked draft quote</button>{maskQuote&&<><small>{maskQuote.model} · {maskQuote.credits} draft credits · cost ceiling USD {(maskQuote.maximumProviderMicroUSD/1000000).toFixed(4)} · paid approval and production disabled</small>{maskQuote.holdAvailable&&<button type="button" disabled={busy||!!heldJob} onClick={()=>void run("hold")}>{heldJob?"Recorded for review":"Record draft job for review"}</button>}{heldJob&&<small>Held job: {heldJob}</small>}</>}</div>}</>}</>}<button type="button" disabled={busy} onClick={()=>void run("provider")}>Check test provider connection (read only)</button><button type="button" disabled={busy} onClick={()=>void run("jobs")}>Refresh masked job history</button>{heldRows.map(j=><div key={j.id} style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap"}}><small>{j.operation} · {j.credits} draft credits</small><button type="button" disabled={busy} onClick={()=>void run("review",j.id)}>Check result and cost review</button></div>)}<small role="status">{message}</small></section>;
}
