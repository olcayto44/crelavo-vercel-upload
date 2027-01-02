"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";

type ShowcaseFilm = {
  href: string;
  kicker: string;
  title: string;
  poster?: string;
  video: string;
  landscape: boolean;
};

const WINDOW_SIZE = 25;
const ROTATION_STEP = 4;
const ROTATION_INTERVAL_MS = 12_000;
const POSTER_SIZES = "(max-width: 980px) 50vw, 25vw";

function canOptimizePoster(src: string) {
  if (src.startsWith("/") && !src.startsWith("//")) return true;
  try {
    const url = new URL(src);
    return url.protocol === "https:" && url.hostname === "cdn.hailuoai.video" &&
      url.pathname.startsWith("/moss/prod/") && !url.search && !url.port && !url.username && !url.password;
  } catch {
    return false;
  }
}

function ShowcaseFilmCard({ film }: { film: ShowcaseFilm }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const cardRef = useRef<HTMLAnchorElement>(null);
  const [visibleWithoutPoster, setVisibleWithoutPoster] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const [allowMotion, setAllowMotion] = useState(false);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const sync = () => setAllowMotion(!motion.matches && !connection?.saveData);
    sync();
    motion.addEventListener("change", sync);
    return () => motion.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const card = cardRef.current;
    if (film.poster || !card || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => setVisibleWithoutPoster(Boolean(entry?.isIntersecting)), { threshold: 0.25 });
    observer.observe(card);
    return () => observer.disconnect();
  }, [film.poster]);

  const showVideo = allowMotion && (hovered || focused);
  const attachVideo = showVideo || (!film.poster && visibleWithoutPoster && allowMotion);

  useEffect(() => {
    const video = videoRef.current;
    if (!showVideo) { setPlaying(false); video?.pause(); return; }
    if (!video) return;
    video.muted = true;
    video.defaultMuted = true;
    void video.play().catch(() => undefined);
    return () => {
      video.pause();
    };
  }, [showVideo, film.video]);

  const className = film.href.endsWith("/lower-ad-costs-showcase")
    ? "film still"
    : film.landscape ? "film ls" : "film";
  const posterStyle = { objectFit: "cover" as const, objectPosition: className === "film still" ? "center 12%" : film.landscape ? "center 32%" : "center" };

  return (
    <a ref={cardRef} className={className} href={film.href}
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}>
      {film.poster && (!posterFailed && canOptimizePoster(film.poster) ? (
        <Image src={film.poster} alt="" fill sizes={POSTER_SIZES} loading="lazy"
          onError={() => setPosterFailed(true)} style={posterStyle} />
      ) : (
        <img src={film.poster} alt="" loading="lazy" decoding="async"
          style={{ ...posterStyle, position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      ))}
      {attachVideo && (
        <video ref={videoRef} muted loop playsInline preload={film.poster ? "none" : "metadata"} src={film.video}
          onPlaying={() => setPlaying(true)} onError={() => setPlaying(false)}
          style={{ opacity: playing || !film.poster ? 1 : 0 }} aria-hidden="true" />
      )}
      <span className="meta"><small>{film.kicker}</small><h3>{film.title}</h3></span>
    </a>
  );
}

export function HomeShowcaseGrid({ films }: { films: ShowcaseFilm[] }) {
  const [startIndex, setStartIndex] = useState(0);
  const [inView, setInView] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => setInView(Boolean(entry?.isIntersecting)));
    observer.observe(grid);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (films.length <= WINDOW_SIZE || !inView || interacting ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setStartIndex((current) => (current + ROTATION_STEP) % films.length);
    }, ROTATION_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [films.length, inView, interacting]);

  const visibleFilms = useMemo(() => {
    const count = Math.min(WINDOW_SIZE, films.length);
    return Array.from({ length: count }, (_, index) => films[(startIndex + index) % films.length]);
  }, [films, startIndex]);

  return <div ref={gridRef} className="films"
    onPointerEnter={() => setInteracting(true)} onPointerLeave={() => setInteracting(false)}
    onFocusCapture={() => setInteracting(true)}
    onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setInteracting(false); }}>
    {visibleFilms.map((film) => <ShowcaseFilmCard film={film} key={film.href} />)}
  </div>;
}
