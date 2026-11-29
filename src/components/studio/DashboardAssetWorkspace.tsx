"use client";
import {useEffect,useState} from "react";
import {supabaseBrowser} from "@/lib/supabase";
import StudioAssetLibrary from "./StudioAssetLibrary";
import StudioAssetExpansion from "./StudioAssetExpansion";
export default function DashboardAssetWorkspace({databaseUrl,publishableKey,projectId}:{databaseUrl:string;publishableKey:string;projectId?:string}){
 const [session,setSession]=useState<{owner:string;token:string}|null>(null),[loaded,setLoaded]=useState(false);
 useEffect(()=>{
  const db=supabaseBrowser();let active=true;
  const {data:{subscription}}=db.auth.onAuthStateChange((_event,s)=>{if(active){setSession(s?{owner:s.user.id,token:s.access_token}:null);setLoaded(true)}});
  void db.auth.getSession().then(r=>{if(active){const s=r.data.session;setSession(s?{owner:s.user.id,token:s.access_token}:null);setLoaded(true)}}).catch(()=>{if(active)setLoaded(true)});
  return()=>{active=false;subscription.unsubscribe()};
 },[]);
 if(!loaded)return <p>Oturum kontrol ediliyor…</p>;
 if(!session)return <p>Kütüphaneyi kullanmak için Crelavo hesabınızla giriş yapın.</p>;
 return <main style={{display:"grid",gap:16,padding:16,maxWidth:1200,margin:"auto"}}><StudioAssetLibrary key={session.owner} token={session.token}/><StudioAssetExpansion key={"extended-"+session.owner} token={session.token} owner={session.owner} databaseUrl={databaseUrl} publishableKey={publishableKey} projectId={projectId}/></main>;
}
