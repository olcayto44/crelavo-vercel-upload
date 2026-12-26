"use client";
import {useState} from "react";
import css from "./StagingPublic.module.css";
export function StagingDemo({before,after,label,caption,beforeSrc,afterSrc,beforeAlt,afterAlt}:{before:string;after:string;label:string;caption?:string;beforeSrc?:string;afterSrc?:string;beforeAlt?:string;afterAlt?:string}){
 const [split,set]=useState(48);
 return <figure className={css.demo}><div className={css.demoFrame} dir="ltr" style={{position:"relative",aspectRatio:beforeSrc&&afterSrc?"1.35":"2",overflow:"hidden",borderRadius:18,background:afterSrc?undefined:"url(/staging-sample.webp) center bottom / cover"}}>
 {beforeSrc&&afterSrc?<><img src={afterSrc} alt={afterAlt??after} width={438} height={438} style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover"}}/><img src={beforeSrc} alt={beforeAlt??before} width={438} height={438} style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover",clipPath:"inset(0 "+(100-split)+"% 0 0)"}}/></>:<div style={{position:"absolute",inset:0,background:"url(/staging-sample.webp) center top / cover",clipPath:"inset(0 "+(100-split)+"% 0 0)"}}/>}
 {[before,after].map((x,i)=><span key={x} style={{position:"absolute",top:12,[i?"right":"left"]:12,color:"white",background:"#0d171dc9",padding:"5px 12px",borderRadius:20,fontSize:13,opacity:(i?100-split:split)>22?1:0}}>{x}</span>)}
 <div style={{position:"absolute",left:split+"%",top:0,height:"100%",width:3,background:"white",display:"grid",alignItems:"center"}}><span style={{background:"white",color:"#17252a",borderRadius:40,width:42,height:42,transform:"translateX(-50%)",display:"grid",placeItems:"center",fontSize:24}}>↔</span></div>
 <input type="range" aria-label={label} min={0} max={100} value={split} onChange={e=>set(+e.target.value)} style={{position:"absolute",inset:0,width:"100%",height:"100%",opacity:0,cursor:"ew-resize",margin:0}}/>
 </div><figcaption>{caption??label}</figcaption></figure>
}

