"use client";
import {useState} from "react";
import Link from "next/link";
type Example={id:string;title:string;description:string;kicker:string;videoUrl:string;imageUrl?:string;orientation?:string;category:string;sector:string};
export function BusinessVideoGallery({examples}:{examples:Example[]}){
 const [category,setCategory]=useState("All formats"),[sector,setSector]=useState("All industries"),[active,setActive]=useState(examples[0]?.id);
 const [limit,setLimit]=useState(12);
 const categories=["All formats",...Array.from(new Set(examples.map(v=>v.category)))],sectors=["All industries",...Array.from(new Set(examples.map(v=>v.sector)))];
 const filtered=examples.filter(v=>(category==="All formats"||v.category===category)&&(sector==="All industries"||v.sector===sector));
 const current=filtered.find(v=>v.id===active)||filtered[0];
 if(!examples.length)return null;
 return <section id="business-gallery" style={{marginBlock:"clamp(40px,6vw,88px)",scrollMarginTop:90}} aria-labelledby="business-gallery-heading">
 <div style={{marginBottom:24}}><span className="badge">Creative portfolio</span><h2 id="business-gallery-heading">Watch advertising concepts in action</h2><p>Explore published Crelavo showcase concepts. These are examples, not verified customer campaign results.</p></div>
 <div style={{display:"flex",flexWrap:"wrap",gap:12,marginBottom:20}}><label>Ad format <select value={category} onChange={e=>{setCategory(e.target.value);setLimit(12)}} style={{padding:10,marginLeft:8,maxWidth:"100%"}}>{categories.map(v=><option key={v}>{v}</option>)}</select></label><label>Industry <select value={sector} onChange={e=>{setSector(e.target.value);setLimit(12)}} style={{padding:10,marginLeft:8,maxWidth:"100%"}}>{sectors.map(v=><option key={v}>{v}</option>)}</select></label></div>
 {current?<><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,320px),1fr))",gap:24,alignItems:"center",background:"var(--cr-surface)",borderRadius:20,padding:"clamp(12px,2vw,24px)"}}>
 <div style={{display:"flex",justifyContent:"center",background:"#080b12",borderRadius:14,overflow:"hidden"}}><video key={current.id} controls playsInline preload="metadata" poster={current.imageUrl} aria-label={current.title} src={current.videoUrl} style={{display:"block",width:current.orientation==="portrait"?"auto":"100%",maxWidth:"100%",height:current.orientation==="portrait"?"min(58vh,560px)":"auto",aspectRatio:current.orientation==="portrait"?"9/16":"16/9",objectFit:"contain"}}/></div>
 <div><span className="badge">{current.kicker}</span><h3 style={{fontSize:"clamp(22px,3vw,36px)"}}>{current.title}</h3><p>{current.description}</p><div className="button-nav"><Link className="btn" href={"/contact?creativeExample="+encodeURIComponent(current.id)}>Request a similar ad</Link><Link className="btn secondary" href={"/showcase/videos/"+current.id}>Example details</Link></div></div></div>
 <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,240px),1fr))",gap:16,marginTop:22}}>{filtered.slice(0,limit).map(v=><button key={v.id} type="button" aria-pressed={v.id===current.id} onClick={()=>setActive(v.id)} style={{textAlign:"left",cursor:"pointer",padding:0,overflow:"hidden",borderRadius:12,border:"1px solid "+(v.id===current.id?"var(--cr-accent)":"var(--cr-line)"),background:"var(--cr-surface)",color:"var(--cr-text)"}}>{v.imageUrl?<img src={v.imageUrl} alt="" loading="lazy" style={{display:"block",width:"100%",aspectRatio:"16/9",objectFit:"contain",background:"#080b12"}}/>:<div style={{display:"grid",placeItems:"center",aspectRatio:"16/9",background:"#080b12",fontSize:32,color:"white"}} aria-hidden="true">▶</div>}<div style={{padding:14}}><small>{v.category} · {v.sector}</small><h3 style={{margin:"6px 0",fontSize:16}}>{v.title}</h3><span>{v.id===current.id?"Selected":"Play example"}</span></div></button>)}</div>
 {filtered.length>limit&&<button className="btn secondary" type="button" style={{marginTop:22}} onClick={()=>setLimit(n=>n+12)}>Show more examples ({filtered.length-limit})</button>}</>:<p>No examples match both filters. Choose another format or industry.</p>}
 </section>
}
