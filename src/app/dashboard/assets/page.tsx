import DashboardAssetWorkspace from "@/components/studio/DashboardAssetWorkspace";
import {libraryEnvironment} from "@/lib/studio-agent/library-environment";
import {z} from "zod";
export const dynamic="force-dynamic";
export const metadata={title:"Crelavo Assets",robots:{index:false,follow:false}};
export default async function AssetsPage({searchParams}:{searchParams:Promise<{project?:string}>}){
 const env=libraryEnvironment();
 const url=(process.env.NEXT_PUBLIC_SUPABASE_URL??process.env.NEXT_PUBLIC_SUPABASE??"").trim().replace(/\/$/,""),key=(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY??process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY??"").trim();
 if(env?.scope!=="production"||!url||!key)return <main style={{padding:24}}><h1>Crelavo Assets</h1><p>Bulut kütüphanesi henüz normal müşteri hesabına açılmadı.</p>{env?.scope==="isolated"&&<a href="/studio-poyo-canary" target="_blank" rel="noopener noreferrer">İzole test kütüphanesini aç (ayrı test girişi)</a>}</main>;
 const project=z.string().uuid().safeParse((await searchParams).project);
 return <DashboardAssetWorkspace databaseUrl={url} publishableKey={key} projectId={project.success?project.data:undefined}/>;
}
