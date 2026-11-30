"use client";

import { useState } from "react";
import {businessChannels} from "@/lib/business-request";
import {useWorkspaceLanguage} from "@/components/assistant-work/useWorkspaceLanguage";

type State = "idle" | "loading" | "success" | "error";

const requesterTypes = [
  "Normal member / customer",
  "Affiliate / partner applicant",
  "Company / enterprise",
  "Visitor / general information"
];

const topics = [
  "Credit was not loaded",
  "Production is delayed or failed",
  "Production revision / output problem",
  "Account, login or email verification issue",
  "Billing, payment or invoice question",
  "Affiliate / partnership application",
  "Affiliate complaint or payout problem",
  "Affiliate technical problem",
  "Affiliate collaboration offer",
  "Enterprise / company offer request",
  "Security, abuse or urgent problem",
  "General information request"
];

export function ContactForm({creativePackage,creativeBilling,creativeBrief,businessInquiry}:{creativePackage?:"starter"|"growth"|"premium";creativeBilling?:"monthly"|"annual";creativeBrief?:string;businessInquiry?:boolean}={}) {
  const {t}=useWorkspaceLanguage();
  const [state, setState] = useState<State>("idle");
  const [message, setMessage] = useState("");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("loading");
    setMessage("");

    const element=event.currentTarget;
    const form = new FormData(element);
    const payload = {
      businessRequest:creativePackage||businessInquiry?{extraImages:Number(form.get("extra_images")??0),extraVideos:Number(form.get("extra_videos")??0),extraSeconds:Number(form.get("extra_seconds")??0),channels:form.getAll("channels").map(String),brandCharacter:form.get("brand_character")==="on"}:undefined,
      creativePackage,
      creativeBilling:creativePackage?creativeBilling??"monthly":undefined,
      fullName: String(form.get("full_name") ?? "").trim(),
      email: String(form.get("email") ?? "").trim().toLowerCase(),
      requesterType: String(form.get("requester_type") ?? "").trim(),
      topic: String(form.get("topic") ?? "").trim(),
      message: String(form.get("message") ?? "").trim(),
      company: String(form.get("company") ?? "").trim(),
      verification: String(form.get("verification") ?? "").trim(),
      website: String(form.get("website") ?? "").trim()
    };

    try{
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      setState("error");
      setMessage(data.error ?? "Contact request could not be sent.");
      return;
    }

    element.reset();
    setState("success");
    setMessage(data.message ?? "Contact request sent. Crelavo support will review it.");
    }catch{setState("error");setMessage("Contact request could not be sent.");}
  }

  return (
    <form className="contact-form" onSubmit={onSubmit}>
      <div className="field"><label>{t("Full name")}</label><input name="full_name" required placeholder="Your full name" /></div>
      <div className="field"><label>{t("Email")}</label><input name="email" type="email" required placeholder="you@example.com" /></div>
      <div className="field">
        <label>{t("Who is contacting us?")}</label>
        <select name="requester_type" required defaultValue={creativePackage||creativeBrief||businessInquiry?"Company / enterprise":""}>
          <option value="" disabled>{t("Select who you are")}</option>
          {requesterTypes.map((type) => <option value={type} key={type}>{t(type)}</option>)}
        </select>
      </div>
      <div className="field">
        <label>{t("Topic")}</label>
        <select name="topic" required defaultValue={creativePackage||creativeBrief||businessInquiry?"Enterprise / company offer request":""}>
          <option value="" disabled>{t("Select a support topic")}</option>
          {topics.map((topic) => <option value={topic} key={topic}>{t(topic)}</option>)}
        </select>
      </div>
      <div className="field"><label>{t("Company or project name")}</label><input name="company" placeholder="Optional" /></div>
      {(creativePackage||businessInquiry)&&<fieldset style={{padding:14,border:"1px solid var(--cr-line)",borderRadius:10}}><legend>Business campaign requirements</legend><p>Optional additions require a separate quote. No payment or automatic publication is started.</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(125px,1fr))",gap:10}}>{[["extra_images","Extra images",1000],["extra_videos","Extra videos",100],["extra_seconds","Extra video seconds",3000]].map(([name,label,max])=><label key={name} style={{display:"grid",gap:5}}>{label}<input type="number" name={String(name)} min={0} max={Number(max)} step={1} defaultValue={0} required/></label>)}</div><p>Target sales and social channels</p><div style={{display:"flex",flexWrap:"wrap",gap:12}}>{businessChannels.map(channel=><label key={channel} style={{display:"flex",alignItems:"center",gap:5}}><input type="checkbox" name="channels" value={channel}/>{channel}</label>)}</div><label style={{display:"flex",alignItems:"center",gap:5,marginTop:14}}><input type="checkbox" name="brand_character"/> Request a reusable authorized brand character / AI influencer</label></fieldset>}
      <div className="field"><label>{t("Message")}</label><textarea name="message" defaultValue={creativeBrief} required minLength={20} rows={6} placeholder={creativePackage?"Product URL, target audience, platforms, video duration and creative goals.":"Tell us what you need help with, including production ID if available."} /></div>
      <div className="field"><label>{t("Security check: type CRELAVO")}</label><input name="verification" required placeholder="CRELAVO" /><small>{t("To confirm you are a real person, type the word CRELAVO exactly as shown.")}</small></div>
      <input aria-hidden="true" autoComplete="off" className="hidden-honeypot" name="website" tabIndex={-1} />
      <button className="btn" disabled={state === "loading"} type="submit">{t(state === "loading" ? "Sending..." : "Send contact request")}</button>
      {message ? <p className="form-message" style={{ color: state === "error" ? "#fca5a5" : "#86efac" }}>{t(message)}</p> : null}
    </form>
  );
}
