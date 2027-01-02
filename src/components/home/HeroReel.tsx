"use client";

import { memo, useEffect, useRef } from "react";

const DESKTOP_SRC = "/hero/hero-04-giant-fashion-city-1920x1080.mp4";
const MOBILE_SRC = "/hero/hero-04-giant-fashion-city-1080x1920.mp4";
const POSTER_SRC = "/hero/hero-04-giant-fashion-city-poster.jpg";
const FALLBACK_SRC = "https://cdn.hailuoai.video/moss/prod/2026-08-08-08/video/1786148830090586661-1786148830070.mp4";

function HeroReelInner() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const media = window.matchMedia("(min-width: 768px)");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const restricted = () => Boolean(connection?.saveData || ["slow-2g", "2g"].includes(connection?.effectiveType ?? ""));
    let timer: number | undefined;
    let ready = false;
    const play = () => { void video.play().catch(() => {}); };
    const pick = () => {
      if (motion.matches || restricted()) {
        video.pause();
        if (video.hasAttribute("src")) {
          video.removeAttribute("src");
          video.load();
        }
        return;
      }
      if (!ready) return;
      const next = media.matches ? DESKTOP_SRC : MOBILE_SRC;
      if (video.getAttribute("src") !== next) {
        delete video.dataset.fallback;
        video.src = next;
        video.load();
      }
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      play();
    };
    // Give the poster and foreground initial paint priority over decorative video.
    const schedule = () => { timer = window.setTimeout(() => { ready = true; pick(); }, 1200); };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    media.addEventListener("change", pick);
    motion.addEventListener("change", pick);
    return () => {
      window.removeEventListener("load", schedule);
      if (timer !== undefined) window.clearTimeout(timer);
      media.removeEventListener("change", pick);
      motion.removeEventListener("change", pick);
      video.pause();
    };
  }, []);

  return (
    <video
      ref={videoRef}
      muted
      loop
      playsInline
      preload="none"
      poster={POSTER_SRC}
      className="hero-video h-full w-full bg-[#020617] object-cover"
      aria-hidden="true"
      onError={(event) => {
        const video = event.currentTarget;
        if (!video.hasAttribute("src") || window.matchMedia("(prefers-reduced-motion: reduce)").matches || video.dataset.fallback === "1") return;
        video.dataset.fallback = "1";
        video.src = FALLBACK_SRC;
        video.load();
        void video.play().catch(() => {});
      }}
    />
  );
}

export const HeroReel = memo(HeroReelInner, () => true);