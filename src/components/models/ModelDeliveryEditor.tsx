"use client";
import {useAuth} from "@/components/auth/AuthProvider";
import LocalVideoEditor from "@/components/studio/LocalVideoEditor";
export function ModelDeliveryEditor({jobId}:{jobId:string}){
 const {user,openAuth}=useAuth();
 if(!user)return <main className="studio-tool-page"><p>Private test video / Özel test videosu</p><button type="button" onClick={()=>openAuth()}>Sign in / Giriş yap</button></main>;
 return <LocalVideoEditor key={user.id+":"+jobId} rehearsalJobId={jobId} allowAnonymousLocalSave={false} cloudSyncEnabled={false} mp4Enabled={false}/>;
}
