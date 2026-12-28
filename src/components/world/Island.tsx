"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { places } from "@/content/places";
import { readTheme, subscribeTheme } from "@/lib/theme";
import type { World } from "./scene";

export function Island() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const hero = useRef<HTMLElement>(null);
  const pins = useRef<(HTMLButtonElement | null)[]>([]);
  const strip = useRef<HTMLUListElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const world = useRef<World | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "flat">("loading");

  useEffect(() => {
    let gone = false;
    const stops: (() => void)[] = [];
    const el = canvas.current!;
    import("./scene")
      .then(({ createWorld }) => {
        if (gone) return;
        el.addEventListener("ready", () => setState("ready"), { once: true });
        const w = createWorld({
          canvas: el,
          pins: pins.current,
          night: readTheme() === "dark",
          still: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onPick: setPicked,
        });
        world.current = w;
        stops.push(subscribeTheme(() => w.setNight(readTheme() === "dark")));
        // Nothing is drawn while the island is off screen.
        let seen = true;
        const update = () => w.setRunning(seen && !document.hidden);
        const io = new IntersectionObserver(([e]) => { seen = e!.isIntersecting; update(); });
        io.observe(el);
        document.addEventListener("visibilitychange", update);
        stops.push(() => { io.disconnect(); document.removeEventListener("visibilitychange", update); w.dispose(); });
      })
      .catch(() => !gone && setState("flat"));
    return () => {
      gone = true;
      stops.forEach((s) => s());
      world.current = null;
    };
  }, []);

  useEffect(() => {
    world.current?.focus(picked);
    if (picked === null) return;
    heading.current?.focus({ preventScroll: true });
    const chip = strip.current?.children[picked] as HTMLElement | undefined;
    if (chip && strip.current) strip.current.scrollTo({ left: chip.offsetLeft - strip.current.clientWidth / 2 + chip.clientWidth / 2, behavior: "smooth" });
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches("input, textarea, [type=range]")) return;
      if (e.key === "Escape") setPicked(null);
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [picked]);

  const step = (by: number) => setPicked((p) => ((p ?? 0) + by + places.length) % places.length);
  const place = picked === null ? null : places[picked]!;

  return (
    <section ref={hero} id="home" className="hero" data-state={state} data-picked={picked !== null}>
      <div className="scene">
        <canvas ref={canvas} aria-hidden="true" />
        {state === "flat" && <img src="/images/island.webp" alt="" className="scene-flat" />}
        <div className="pins" aria-hidden="true">
          {places.map((p, i) => (
            <button key={p.id} type="button" tabIndex={-1} ref={(el) => { pins.current[i] = el; }} data-on={picked === i} onClick={() => setPicked(i)}>
              <span>{p.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="intro" inert={picked !== null}>
        <h1>Mahmudul Mashrafe</h1>
        <p>I turn data into research, products and apps. Ten of them live on this island.</p>
        <div className="row">
          <button type="button" className="button" onClick={() => setPicked(0)}>Take the tour</button>
          <a className="text-link" href="#about">About me</a>
        </div>
      </div>

      {place && (
        <article className="place" key={place.id}>
          <button type="button" className="icon-button close" onClick={() => setPicked(null)} aria-label="Back to the whole island"><X size={20} aria-hidden /></button>
          <h2 ref={heading} tabIndex={-1}>{place.title}</h2>
          <p>{place.line}</p>
          <div className="row">
            {place.href.startsWith("/") ? (
              <Link className="button" href={place.href}>{place.linkLabel}</Link>
            ) : (
              <a className="button" href={place.href} target="_blank" rel="noreferrer">{place.linkLabel}</a>
            )}
            <span className="steps">
              <button type="button" className="icon-button" onClick={() => step(-1)} aria-label="Previous place"><ArrowLeft size={20} aria-hidden /></button>
              <button type="button" className="icon-button" onClick={() => step(1)} aria-label="Next place"><ArrowRight size={20} aria-hidden /></button>
            </span>
          </div>
        </article>
      )}

      <nav className="strip" aria-label="Places on the island">
        <ul ref={strip}>
          {places.map((p, i) => (
            <li key={p.id}>
              <button type="button" aria-pressed={picked === i} onClick={() => setPicked(picked === i ? null : i)}>{p.name}</button>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}
