import { Suspense } from "react";
import { redirect } from "next/navigation";
import AssistantPage from "@/components/assistant-work/AssistantPage";
import {assistantStudioDestination,first,type Query} from "@/lib/studio-agent/assistant-route";
export default async function AssistantWorkspacePage({searchParams}:{searchParams:Promise<Query>}){
 const query=await searchParams;
 // Retain explicit access to legacy tab-local projects; do not migrate, erase or submit them.
 if(first(query.legacy)==="1")return <Suspense fallback={null}><AssistantPage/></Suspense>;
 redirect(assistantStudioDestination(query));
}
