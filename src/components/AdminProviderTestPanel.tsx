"use client";

import { useEffect, useState, useRef } from "react";
import { AdminCredentialFields } from "@/components/AdminCredentialFields";
import { adminApiHeaders } from "@/lib/admin-client-auth";
import { supabaseBrowser } from "@/lib/supabase";

const providerTests = [
  { id: "readiness", label: "Readiness" },
  { id: "openai", label: "OpenAI" },
  { id: "gemini", label: "Gemini" },
  { id: "replicate", label: "Replicate" },
  { id: "minimax", label: "MiniMax" },
  { id: "kie", label: "Kie.ai" },
  { id: "poyo", label: "PoYo.ai" },
  { id: "higgsfield", label: "Higgsfield" },
  { id: "google-maps", label: "Google Maps" },
  { id: "apify", label: "Apify" },
  { id: "dataforseo", label: "DataForSEO" },
  { id: "meta", label: "Meta" },
  { id: "whop", label: "Whop webhook" },
  { id: "indexnow", label: "Bing IndexNow" },
  { id: "tiktok", label: "TikTok OAuth" },
  { id: "youtube", label: "YouTube OAuth" },
  { id: "elevenlabs", label: "ElevenLabs" },
  { id: "heygen", label: "HeyGen" },
  { id: "stability", label: "Stability AI" },
  { id: "music", label: "Music API safe readiness" },
  { id: "kling", label: "Kling readiness" },
  { id: "fal", label: "Fal readiness" },
  { id: "runway", label: "Runway readiness" },
  { id: "shotstack", label: "Shotstack safe readiness" },
  { id: "video", label: "Selected video provider" },
  { id: "shopify", label: "Shopify app" }
];

const safeBatchIds = ["readiness","openai","whop","tiktok","youtube","elevenlabs","heygen","stability","kling","fal","runway","shotstack","video","shopify"];
const configOnly = new Set(["google-maps","apify","meta","minimax","higgsfield","readiness","whop","indexnow","tiktok","youtube","music","kling","fal","runway","shotstack","video","shopify"]);

type TestResult = { ok?: boolean; error?: string; detail?: {status?:string}; provider?: string };

export function AdminProviderTestPanel() {
  const [adminEmail, setAdminEmail] = useState("");
  const [adminToken, setAdminToken] = useState("");
  const [running, setRunning] = useState("");
  const [batch, setBatch] = useState(false);
  const lock=useRef(false);
  const [results, setResults] = useState<Record<string, TestResult>>({});

  useEffect(() => {
    supabaseBrowser().auth.getUser().then(({ data }) => {
      if (data.user?.email) setAdminEmail(data.user.email);
    });
  }, []);

  async function runTest(provider: string) {
    setRunning(provider);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(`/api/admin/provider-tests?provider=${encodeURIComponent(provider)}`, { headers: adminApiHeaders(adminEmail, adminToken), signal: controller.signal });
      const data = await response.json().catch(() => ({ ok: false, error: "Invalid provider test response" }));
      setResults((current) => ({ ...current, [provider]: data }));
    } catch (error) {
      const timedOut = error instanceof Error && error.name === "AbortError";
      setResults((current) => ({
        ...current,
        [provider]: {
          ok: false,
          provider,
          error: timedOut ? "Provider test timed out after 20 seconds." : error instanceof Error ? error.message : "Provider test could not be started."
        }
      }));
    } finally {
      window.clearTimeout(timeout);
      setRunning("");
    }
  }

  async function runSafeBatch() {
    if(lock.current)return;lock.current=true;setBatch(true);
    try{for(const id of safeBatchIds)await runTest(id);}finally{lock.current=false;setBatch(false);}
  }
  async function runIndividual(provider:string){
    if(lock.current)return;
    lock.current=true;try{await runTest(provider);}finally{lock.current=false;}
  }

  return (
    <section className="card admin-wide-card" style={{ marginTop: 20 }}>
      <span className="badge">Live provider tests</span>
      <h2>Run controlled API checks from admin</h2>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>These checks confirm keys and basic API access without showing secrets. All checks are read-only or configuration-only; no paid lookup or generation is dispatched. Configuration checks do not verify production permissions.</p>
      <AdminCredentialFields adminEmail={adminEmail} adminToken={adminToken} onAdminEmailChange={setAdminEmail} onAdminTokenChange={setAdminToken} />
      <div className="admin-faq-actions" style={{ marginTop: 12 }}>
        <button className="btn" type="button" onClick={runSafeBatch} disabled={batch||Boolean(running)}>{running ? `Testing ${running}...` : "Run safe batch"}</button>
      </div>
      <div className="admin-info-grid" style={{ marginTop: 12 }}>
        {providerTests.map((item) => {
          const result = results[item.id];
          return (
            <div key={item.id}>
              <span>{item.label}</span>
              <strong>{result ? result.ok ? result.detail?.status==="AUTHENTICATED" ? "API access verified" : result.detail?.status==="MODEL_ENDPOINT_OK" ? "Model endpoint accessible" : configOnly.has(item.id)||result.detail?.status==="CONFIGURED_ONLY" ? "Configuration checked" : "Check returned" : "Failed" : "Not tested"}</strong>
              <small>{result?.error || result?.detail?.status || (result?.ok ? "Production not verified" : "Click test")}</small>
              <button className="btn secondary" type="button" onClick={() => runIndividual(item.id)} disabled={batch||Boolean(running)}>{running === item.id ? "Testing..." : "Test"}</button>
              {result ? <pre style={{ whiteSpace: "pre-wrap", fontSize: 11, maxHeight: 140, overflow: "auto" }}>{result.ok ? "Check completed. See the read-only connection review for verification status." : "Check failed. Review provider configuration."}</pre> : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
