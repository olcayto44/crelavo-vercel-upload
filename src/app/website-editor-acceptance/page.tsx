import {notFound} from "next/navigation";
import {websiteEditorTestEnvironment} from "@/lib/website-editor-test-environment";
import WebsiteEditorAcceptance from "./WebsiteEditorAcceptance";
export const dynamic="force-dynamic";
export const metadata={title:"Website Studio · İzole kabul testi",robots:{index:false,follow:false}};
export default function Page(){
 const e=websiteEditorTestEnvironment();
 if(!e)notFound();
 return <WebsiteEditorAcceptance origin={e.origin} publishableKey={e.publishableKey} projectId={e.projectId}/>;
}
