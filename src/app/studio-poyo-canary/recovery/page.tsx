import {notFound} from "next/navigation";
import {poyoCanaryEnvironment} from "@/lib/studio-agent/poyo-magi-canary-service";
import PoyoRecovery from "@/components/studio/PoyoRecovery";
export const dynamic="force-dynamic";
export const metadata={title:"Test account recovery | Crelavo",robots:{index:false,follow:false}};
export default function Page(){
 const e=poyoCanaryEnvironment(),key=process.env.STUDIO_POYO_TEST_PUBLISHABLE_KEY?.trim()??"";
 if(!e||!key.startsWith("sb_publishable_"))notFound();
 return <PoyoRecovery databaseUrl="https://bwzxdxqgrgbsvndinmrv.supabase.co" publishableKey={key}/>;
}
