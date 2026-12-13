import {redirect} from "next/navigation";
import {assistantStudioDestination,type Query} from "@/lib/studio-agent/assistant-route";
export default async function CreatePage({searchParams}:{searchParams:Promise<Query>}){
 redirect(assistantStudioDestination(await searchParams));
}
