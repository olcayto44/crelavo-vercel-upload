"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { adminApiHeaders, getStoredAdminApiToken } from "@/lib/admin-client-auth";
export function AdminSidebarAlert() {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => { let active = true; const load = () => fetch("/api/admin/notifications", { credentials: "include", headers: adminApiHeaders("", getStoredAdminApiToken()), cache: "no-store" }).then((r) => r.json()).then((data) => { if (active) setCount(typeof data.total==="number"&&Number.isFinite(data.total)?data.total:null); }).catch(() => { if (active) setCount(null); }); load(); const timer = window.setInterval(load, 30000); return () => { active = false; window.clearInterval(timer); }; }, []);
  return <Link href="/admin/inbox" className={`admin-sidebar-alert ${count ? "has-alerts" : ""}`}><span className="admin-sidebar-alert-label">Bildirimler / Gelen kutusu</span><strong className="admin-sidebar-alert-count">{count === null ? "-" : count}</strong></Link>;
}
