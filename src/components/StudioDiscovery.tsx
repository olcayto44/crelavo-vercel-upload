import { DashboardText } from "@/components/DashboardLanguage";
import Link from "next/link";
import { studioSurfaces } from "@/lib/studio-surfaces";

export function StudioDiscovery({ privateWorkspace = false }: { privateWorkspace?: boolean }) {
 return <section className="production-hero-card clean-feed-section" style={{ marginTop: 24 }} aria-label="Crelavo Studio tools">
  <h2><DashboardText value={"Studio & editing tools"}/></h2>
  <p><DashboardText value={"Plan a production or work directly with your own media."}/></p>
  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(220px,100%),1fr))", gap: 14, marginTop: 16 }}>
   {privateWorkspace && <article className="card" style={{display:"flex",flexDirection:"column",gap:12}}><h3><DashboardText value={"Crelavo Exclusive"}/></h3><p><DashboardText value={"Browse trained fictional characters, reference poses and their actual readiness."}/></p><Link className="btn" style={{marginTop:"auto"}} href="/dashboard/character-library"><DashboardText value={"Character Library"}/></Link></article>}
   <article className="card" style={{display:"flex",flexDirection:"column",gap:12}}>
    <div aria-hidden="true" style={{aspectRatio:"2",borderRadius:12,background:"url(/staging-sample.webp) center bottom / cover"}}/>
    <h3>Real Estate · Virtual Staging</h3><p>Compare empty and furnished rooms for sale or rent. Try four furnishing levels.</p>
    <Link className="btn" style={{marginTop:"auto"}} href={privateWorkspace?"/dashboard/real-estate":"/virtual-staging"}>{privateWorkspace?"Open workspace":"Explore virtual staging"}</Link>
   </article>
   {studioSurfaces.map(surface => <article className="card" key={surface.path} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
    <h3>{privateWorkspace?<DashboardText value={surface.title}/>:surface.title}</h3><p>{privateWorkspace?<DashboardText value={surface.description}/>:surface.description}</p>
    <Link className="btn" style={{marginTop:"auto"}} href={privateWorkspace ? surface.workspace : surface.path}>{privateWorkspace ? <DashboardText value="Open workspace"/> : "Explore " + surface.title}</Link>
   </article>)}
  </div>
 </section>;
}
