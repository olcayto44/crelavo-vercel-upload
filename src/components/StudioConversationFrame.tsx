"use client";
import { useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase";
export function StudioConversationFrame({document}:{document:string}) {
  const frame=useRef<HTMLIFrameElement>(null);
  const [session,setSession]=useState<{accessToken:string;userId:string}|null>(null);
  useEffect(()=>{
    let active=true;const client=supabaseBrowser();
    const assign=(value:{access_token:string;user:{id:string}}|null)=>{if(active)setSession(value?{accessToken:value.access_token,userId:value.user.id}:null)};
    // Auth events can arrive before getSession resolves. Never let an older
    // getSession response overwrite a newer sign-in, refresh, or sign-out.
    let authEventReceived=false;
    const {data}=client.auth.onAuthStateChange((_event,value)=>{
      authEventReceived=true;
      assign(value);
    });
    void client.auth.getSession().then(({data})=>{
      if(!authEventReceived)assign(data.session);
    }).catch(()=>{if(!authEventReceived)assign(null)});
    return()=>{active=false;data.subscription.unsubscribe()};
  },[]);
  useEffect(()=>{
    const openCloud=(event:MessageEvent)=>{
      if(event.origin!==window.location.origin||event.source!==frame.current?.contentWindow||!session)return;
      if(event.data?.type==="crelavo-studio-open-character-library"){window.location.assign("/dashboard/character-library?uiLang="+(["en","tr","de","fr","zh"].includes(event.data.language)?event.data.language:"en"));return;}
      if(event.data?.type!=="crelavo-studio-open-cloud-elements")return;
      const category=event.data.category;
      if(typeof category!=="string"||!/^[a-z][a-z0-9_]{0,63}$/.test(category))return;
      window.location.assign("/dashboard/studio-elements?studioCategory="+encodeURIComponent(category));
    };
    window.addEventListener("message",openCloud);
    return()=>window.removeEventListener("message",openCloud);
  },[session]);
  const deliver=()=>frame.current?.contentWindow?.postMessage({type:"crelavo-studio-session",accessToken:session?.accessToken??null,userId:session?.userId??null},window.location.origin);
  useEffect(deliver,[session]);
  return <iframe ref={frame} title="Crelavo Studio V2 conversation" allowFullScreen srcDoc={document} onLoad={deliver} sandbox="allow-scripts allow-same-origin allow-downloads allow-modals" style={{display:"block",width:"100%",height:"100dvh",border:0}}/>;
}
