import "../dashboard/studio-video-editor/video-workspace.css";
import {notFound} from "next/navigation";
import {poyoCanaryEnvironment} from "@/lib/studio-agent/poyo-magi-canary-service";
import PoyoMagiWorkspace from "@/components/studio/PoyoMagiWorkspace";
export const dynamic="force-dynamic";
export const metadata={title:"MAGI-2 Isolated Acceptance | Crelavo",robots:{index:false,follow:false}};
export default function Page(){
 const e=poyoCanaryEnvironment(),key=process.env.STUDIO_POYO_TEST_PUBLISHABLE_KEY?.trim()??"";
 let publishable=key.startsWith("sb_publishable_");
 if(!publishable){try{const payload=JSON.parse(Buffer.from(key.split(".")[1],"base64url").toString("utf8"));publishable=payload.role==="anon"&&payload.ref==="bwzxdxqgrgbsvndinmrv"}catch{}}
 if(!e||!publishable)notFound();
 return <PoyoMagiWorkspace databaseUrl="https://bwzxdxqgrgbsvndinmrv.supabase.co" publishableKey={key}/>;
}
