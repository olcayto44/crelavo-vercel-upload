import {notFound} from "next/navigation";
import {centralVideoCanaryEnvironment} from "@/lib/studio-agent/central-video-canary-service";
import CanaryVideoWorkspace from "@/components/studio/CanaryVideoWorkspace";
export const dynamic="force-dynamic";
export const metadata={title:"Isolated Video Acceptance | Crelavo",robots:{index:false,follow:false}};
export default function Page(){
 const e=centralVideoCanaryEnvironment(),key=process.env.STUDIO_AGENT_TEST_PUBLISHABLE_KEY?.trim()??"";
 // Only a publishable (or legacy anon) key may cross the server/client boundary.
 let publishable=key.startsWith("sb_publishable_");
 if(!publishable){try{const payload=JSON.parse(Buffer.from(key.split(".")[1],"base64url").toString("utf8"));publishable=payload.role==="anon"&&payload.ref==="bwzxdxqgrgbsvndinmrv"}catch{}}
 if(!e||!publishable)notFound();
 return <CanaryVideoWorkspace databaseUrl="https://bwzxdxqgrgbsvndinmrv.supabase.co" publishableKey={key}/>;
}
