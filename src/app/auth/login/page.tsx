"use client";
import {useEffect} from "react";
import {useRouter} from "next/navigation";
import {useAuth} from "@/components/auth/AuthProvider";
export default function LoginPage(){
 const {user,loading,openAuth}=useAuth(),router=useRouter();
 useEffect(()=>{if(loading)return;if(user){router.replace("/dashboard");return;}openAuth("login",{next:"/dashboard"});},[user,loading,openAuth,router]);
 return <main className="container section"><h1>Sign in to Crelavo</h1><p>Sign in to your existing account. Signing in does not start a checkout or subscription.</p><button className="btn" type="button" disabled={loading} onClick={()=>openAuth("login",{next:"/dashboard"})}>Sign in</button><p><a href="/affiliate">Partner applications</a> · <a href="/pricing">Membership plans</a></p></main>;
}
