"use client";

import Link from "next/link";
import { useState } from "react";

/** Same limits as the real system: over 65 cm the soil is drying, under 48 cm the field is flooded. */
function decide(gap: number, rain: boolean) {
  if (gap < 48) return { pump: false, text: "Flooded. The pump stays off." };
  if (gap <= 65) return { pump: false, text: "Still wet enough. The pump stays off." };
  if (rain) return { pump: false, text: "Dry, but rain is coming. The pump waits." };
  return { pump: true, text: "Dry, and no rain in sight. The pump starts." };
}

const plants = [28, 62, 96, 250, 284, 318, 352, 386];

export function PaddyDemo() {
  const [gap, setGap] = useState(56);
  const [rain, setRain] = useState(false);
  const { pump, text } = decide(gap, rain);
  const y = 40 + (gap - 30) * 3.3;

  return (
    <article className="demo demo-paddy">
      <svg viewBox="0 0 420 270" role="img" aria-label={`A rice field cut open. The water is ${gap} centimetres below the sensor.`}>
        <rect width="420" height="270" className="p-sky" />
        {rain && (
          <g className="p-rain">
            <path d="M60 30a16 16 0 0 1 30-8 20 20 0 0 1 36 6 13 13 0 0 1 0 26H66a12 12 0 0 1-6-24z" />
            {[72, 88, 104, 120].map((x) => <line key={x} x1={x} y1="60" x2={x - 5} y2="76" />)}
          </g>
        )}
        <rect y="120" width="420" height="150" className="p-soil" />
        <rect y={y} width="420" height={270 - y} className="p-water" />
        <line x1="0" x2="420" y1={y} y2={y} className="p-surface" />
        {plants.map((x, i) => (
          <g key={x} transform={`translate(${x} 124)`} className="p-rice">
            <path d="M0 0C-3-26-13-44-20-50M0 0C0-32 1-50 3-66M0 0C5-24 14-38 23-44" />
            <path className="p-grain" d={i % 2 ? "M3-66q7 3 8 12" : "M-20-50q-7 1-10 9"} />
          </g>
        ))}
        <rect x="158" y="22" width="44" height="236" className="p-pipe" />
        <rect x="162" y={y} width="36" height={258 - y} className="p-water strong" />
        <line x1="180" x2="180" y1="38" y2={y - 5} className="p-beam" />
        <rect x="154" y="10" width="52" height="24" rx="4" className="p-sensor" />
        <line x1="148" x2="212" y1={40 + 18 * 3.3} y2={40 + 18 * 3.3} className="p-mark" />
        <line x1="148" x2="212" y1={40 + 35 * 3.3} y2={40 + 35 * 3.3} className="p-mark" />
        <text x="218" y={44 + 18 * 3.3}>48</text>
        <text x="218" y={44 + 35 * 3.3}>65</text>
        <g transform="translate(372 88)" className={pump ? "p-pump on" : "p-pump"}>
          <rect x="-26" y="-18" width="52" height="38" rx="5" />
          <g><path d="M0-11V11M-11 0H11M-8-8 8 8M8-8-8 8" /></g>
          <path className="p-jet" d="M-26-4C-50-4-54 10-55 30" />
        </g>
      </svg>
      <div className="demo-text">
        <h3>Should the pump run?</h3>
        <label htmlFor="gap">Sensor to water <output>{gap} cm</output></label>
        <input id="gap" type="range" min={30} max={80} value={gap} onChange={(e) => setGap(+e.target.value)} />
        <label className="check"><input type="checkbox" checked={rain} onChange={(e) => setRain(e.target.checked)} /> Rain in the next few hours</label>
        <p className="reading" aria-live="polite">{text}</p>
        <Link className="text-link" href="/projects/awd-irrigation">See the real field system</Link>
      </div>
    </article>
  );
}
