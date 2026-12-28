"use client";

import Link from "next/link";
import { ChevronDown, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { EegDemo } from "@/components/demos/EegDemo";
import { PaddyDemo } from "@/components/demos/PaddyDemo";
import { PatientsDemo } from "@/components/demos/PatientsDemo";
import { Contact } from "@/components/site/Contact";
import { stops } from "@/content/journey";
import type { Journey as Scene } from "./scene";

const demos = { eeg: EegDemo, paddy: PaddyDemo, patients: PatientsDemo };

export function Journey() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const parts = useRef<(HTMLElement | null)[]>([]);
  const box = useRef<HTMLDialogElement>(null);
  const scene = useRef<Scene | null>(null);
  const sail = useRef(0);
  const [at, setAt] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "flat">("loading");
  const [demo, setDemo] = useState<keyof typeof demos | null>(null);
  const [sailing, setSailing] = useState(false);

  useEffect(() => {
    let gone = false, seen = true;
    const el = canvas.current!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let middles: number[] = [];
    const measure = () => { middles = parts.current.map((p) => { const r = p!.getBoundingClientRect(); return r.top + window.scrollY + (p!.id === "contact" ? window.innerHeight : r.height) / 2; }); follow(); };
    const follow = () => {
      const y = window.scrollY + window.innerHeight / 2, last = middles.length - 1;
      let i = 0;
      while (i < last - 1 && y > middles[i + 1]!) i++;
      const t = Math.min(1, Math.max(0, (y - middles[i]!) / (middles[i + 1]! - middles[i]!)));
      // Slows near a stop and moves on between two of them.
      const u = i + (t * 0.45 + t * t * (3 - 2 * t) * 0.55);
      scene.current?.setProgress(u);
      setAt(Math.round(u));
    };
    const run = () => scene.current?.setRunning(seen && !document.hidden);
    const io = new IntersectionObserver(([e]) => { seen = e!.isIntersecting; run(); });
    io.observe(wrap.current!);
    const ro = new ResizeObserver(measure);
    ro.observe(document.body);
    window.addEventListener("scroll", follow, { passive: true });
    document.addEventListener("visibilitychange", run);
    measure();
    import("./scene")
      .then(({ createJourney }) => {
        if (gone) return;
        el.addEventListener("ready", () => setState("ready"), { once: true });
        scene.current = createJourney(el, still);
        follow();
        run();
      })
      .catch((e) => { console.error(e); if (!gone) setState("flat"); });
    return () => {
      gone = true;
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("scroll", follow);
      document.removeEventListener("visibilitychange", run);
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  /* Sailing by itself: the page scrolls slowly until the visitor takes over. */
  useEffect(() => {
    if (!sailing) return;
    let last = performance.now(), y = window.scrollY;
    const stop = () => setSailing(false);
    const tick = (ms: number) => {
      y += Math.min(0.05, (ms - last) / 1000) * window.innerHeight * 0.3;
      last = ms;
      window.scrollTo({ top: y, behavior: "instant" });
      const end = parts.current[stops.length - 1]!;
      if (end.getBoundingClientRect().top <= 0) return stop();
      sail.current = requestAnimationFrame(tick);
    };
    sail.current = requestAnimationFrame(tick);
    const names = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    names.forEach((n) => window.addEventListener(n, stop, { passive: true }));
    return () => { cancelAnimationFrame(sail.current); names.forEach((n) => window.removeEventListener(n, stop)); };
  }, [sailing]);

  useEffect(() => { if (demo) box.current?.showModal(); }, [demo]);

  const go = (i: number) => {
    const p = parts.current[i]!, r = p.getBoundingClientRect();
    window.scrollTo({ top: r.top + window.scrollY + (i === stops.length - 1 ? 0 : (r.height - window.innerHeight) / 2) });
  };
  const Demo = demo && demos[demo];

  return (
    <div className="journey" ref={wrap} data-state={state}>
      <canvas ref={canvas} aria-hidden="true" />
      {state === "loading" && <p className="loading" role="status">Filling the river</p>}

      <nav className="rail" aria-label="Stops on the river">
        {stops.map((s, i) => (
          <button key={s.id} type="button" aria-current={at === i ? "step" : undefined} data-past={i < at} onClick={() => go(i)}>
            <span>{s.year ? `${s.year} ${s.rail}` : s.rail}</span>
          </button>
        ))}
      </nav>

      {stops.map((s, i) => (
        <section key={s.id} id={s.id} ref={(el) => { parts.current[i] = el; }} className={`stop stop-${i === 0 ? "first" : i === stops.length - 1 ? "last" : s.side > 0 ? "left" : "right"}`} aria-labelledby={`${s.id}-title`}>
          {i === 0 ? (
            <div className="opening">
              <h1 id="home-title">{s.title}</h1>
              <p>{s.line}</p>
              <div className="row">
                <button type="button" className="button" onClick={() => setSailing(true)}>Start sailing</button>
                <Link className="text-link" href="/work">Skip to my work</Link>
              </div>
              <button type="button" className="scroll-hint" onClick={() => go(1)}>Or scroll <ChevronDown size={20} aria-hidden /></button>
            </div>
          ) : i === stops.length - 1 ? (
            <>
              <div className="ending">
                <h2 id="contact-title">{s.title}</h2>
                <p>{s.line}</p>
                <a className="button" href="#write">Write to me</a>
              </div>
              <div id="write"><Contact /></div>
            </>
          ) : (
            <article className="chapter">
              <h2 id={`${s.id}-title`}>{s.title}</h2>
              <p>{s.line}</p>
              {(s.demo || s.links) && (
                <div className="row">
                  {s.demo && <button type="button" className="button" onClick={() => setDemo(s.demo!.id)}>{s.demo.label}</button>}
                  {s.links?.map((l) => l.href.startsWith("/")
                    ? <Link key={l.href} className="text-link" href={l.href}>{l.label}</Link>
                    : <a key={l.href} className="text-link" href={l.href} target="_blank" rel="noreferrer">{l.label}</a>)}
                </div>
              )}
            </article>
          )}
        </section>
      ))}

      <dialog ref={box} className="demo-box" onClose={() => setDemo(null)} onClick={(e) => e.target === e.currentTarget && box.current?.close()} aria-label="Try the research">
        <button type="button" className="icon-button" onClick={() => box.current?.close()} aria-label="Close"><X size={22} aria-hidden /></button>
        {Demo && <Demo />}
      </dialog>
    </div>
  );
}
