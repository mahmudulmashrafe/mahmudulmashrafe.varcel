"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const BASE = 200;
const band = (hz: number) =>
  hz < 8 ? "Theta, the drowsy range." : hz <= 12 ? "Alpha, the calm range my thesis works with." : "Beta, the alert range.";

/** Two real tones, one for each ear. The difference between them is the beat. */
export function EegDemo() {
  const [beat, setBeat] = useState(10);
  const [on, setOn] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const audio = useRef<{ ctx: AudioContext; right: OscillatorNode; gain: GainNode } | null>(null);
  const live = useRef({ beat, on });
  live.current = { beat, on };

  const stop = () => {
    const a = audio.current;
    audio.current = null;
    if (!a) return;
    a.gain.gain.setTargetAtTime(0, a.ctx.currentTime, 0.05);
    window.setTimeout(() => void a.ctx.close(), 300);
  };

  const toggle = () => {
    if (on) stop();
    else {
      const ctx = new AudioContext();
      const gain = ctx.createGain();
      const sides = ctx.createChannelMerger(2);
      const left = ctx.createOscillator(), right = ctx.createOscillator();
      left.frequency.value = BASE;
      right.frequency.value = BASE + beat;
      left.connect(sides, 0, 0);
      right.connect(sides, 0, 1);
      sides.connect(gain).connect(ctx.destination);
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(0.09, ctx.currentTime, 0.2);
      left.start();
      right.start();
      audio.current = { ctx, right, gain };
    }
    setOn(!on);
  };

  useEffect(() => () => stop(), []);
  useEffect(() => {
    const a = audio.current;
    a?.right.frequency.setTargetAtTime(BASE + beat, a.ctx.currentTime, 0.05);
  }, [beat]);

  useEffect(() => {
    const el = canvas.current!;
    const g = el.getContext("2d")!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0, seen = false, t = 0, last = 0;
    const size = () => {
      const r = el.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
      el.width = r.width * d; el.height = r.height * d;
    };
    const draw = (ms: number) => {
      frame = seen ? requestAnimationFrame(draw) : 0;
      const dt = Math.min(0.05, (ms - last) / 1000);
      last = ms;
      if (!calm || live.current.on) t += dt * (live.current.on ? 0.05 : 0.015);
      const { width: w, height: h } = el, b = live.current.beat, d = h / 300;
      g.clearRect(0, 0, w, h);
      g.lineJoin = "round";
      // Half a second across. The tones are drawn five times slower so the eye can follow them.
      const line = (y: number, amp: number, f: (s: number) => number, color: string, width: number) => {
        g.beginPath();
        for (let x = 0; x <= w; x += Math.max(1, d)) g.lineTo(x, y + f((x / w) * 0.5 + t) * amp);
        g.strokeStyle = color; g.lineWidth = width * d; g.stroke();
      };
      const p = Math.PI * 2;
      line(h * 0.14, h * 0.075, (s) => Math.sin(p * 40 * s), "#8fd3c8", 2);
      line(h * 0.34, h * 0.075, (s) => Math.sin(p * (40 + b) * s), "#f2b84b", 2);
      const sum = (s: number) => (Math.sin(p * 40 * s) + Math.sin(p * (40 + b) * s)) / 2;
      line(h * 0.72, h * 0.23, sum, "rgba(255,255,255,.42)", 1.5);
      for (const side of [1, -1]) line(h * 0.72, h * 0.23 * side, (s) => Math.abs(Math.cos(p * (b / 2) * s)), "#ff6aa5", 3.5);
    };
    const ro = new ResizeObserver(size);
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => {
      seen = e!.isIntersecting;
      if (seen && !frame) frame = requestAnimationFrame(draw);
    });
    io.observe(el);
    return () => { cancelAnimationFrame(frame); ro.disconnect(); io.disconnect(); };
  }, []);

  return (
    <article className="demo demo-eeg">
      <div className="demo-text">
        <h3>Hear a beat that isn’t there</h3>
        <p>Give each ear a slightly different tone and the brain hears the gap between them. My thesis explores using that beat against migraine.</p>
        <label htmlFor="beat">Gap between the ears <output>{beat} Hz</output></label>
        <input id="beat" type="range" min={4} max={20} value={beat} onChange={(e) => setBeat(+e.target.value)} />
        <p className="reading" aria-live="polite">{band(beat)}</p>
        <div className="row">
          <button type="button" className="button light" onClick={toggle}>{on ? "Stop the sound" : "Play the sound"}</button>
          <Link className="text-link" href="/projects/eeg-migraine">Read the thesis</Link>
        </div>
        <p className="note">Needs headphones. A demonstration, not a treatment.</p>
      </div>
      <figure>
        <canvas ref={canvas} role="img" aria-label={`Two tones ${beat} hertz apart, and the slow beat they make together`} />
        <figcaption><span>Left ear</span><span>Right ear</span><span>What the brain hears</span></figcaption>
      </figure>
    </article>
  );
}
