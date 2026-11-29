import {notFound} from "next/navigation";
import {websiteEditorTestEnvironment} from "@/lib/website-editor-test-environment";
import WebsiteEditorAcceptance from "./WebsiteEditorAcceptance";
export const dynamic="force-dynamic";
export const metadata={title:"Website Studio · İzole kabul testi",robots:{index:false,follow:false}};
export default function Page(){
 const e=websiteEditorTestEnvironment();
 if(!e)notFound();
 return <WebsiteEditorAcceptance origin={e.origin} publishableKey={e.publishableKey} projectId={e.projectId} aiTestEnabled={process.env.STUDIO_WEBSITE_EDITOR_TEST_AI_MAX_MICRO_USD==="50000"&&!!process.env.STUDIO_AGENT_TEST_PROVIDER_KEY?.trim()}/>;
}
