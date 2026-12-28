"use client";

import Link from "next/link";
import { useState } from "react";

const TOTAL = 257;
const RIGHT = 229; // 89.16% accuracy on the held-out patients, to the nearest patient
const missed = new Set<number>();
for (let i = 7; missed.size < TOTAL - RIGHT; i = (i * 73 + 41) % TOTAL) missed.add(i);

export function PatientsDemo() {
  const [guess, setGuess] = useState(150);
  const [shown, setShown] = useState(false);
  const off = Math.abs(guess - RIGHT);

  return (
    <article className="demo demo-patients">
      <div className="demo-text">
        <h3>How often is BioTheraX right?</h3>
        <p>I tested it on 257 patient records it had never seen. Guess how many it got right. This is a research result, not medical advice.</p>
      </div>
      <div className="dots" data-shown={shown} role="img" aria-label={shown ? `${RIGHT} of ${TOTAL} dots filled` : `${guess} of ${TOTAL} dots filled`}>
        {Array.from({ length: TOTAL }, (_, i) => (
          <i key={i} className={shown ? (missed.has(i) ? "miss" : "hit") : i < guess ? "guess" : ""} style={shown ? { transitionDelay: `${i * 2}ms` } : undefined} />
        ))}
      </div>
      <div className="demo-text">
        <label htmlFor="guess">Your guess <output>{guess}</output></label>
        <input id="guess" type="range" min={0} max={TOTAL} value={guess} onChange={(e) => { setGuess(+e.target.value); setShown(false); }} />
        <p className="reading" aria-live="polite">
          {shown ? `About ${RIGHT} of 257, which is 89.16%. ${off < 6 ? "Great guess." : `You were ${off} ${guess < RIGHT ? "under" : "over"}.`}` : "\u00a0"}
        </p>
        <div className="row">
          <button type="button" className="button" onClick={() => setShown(true)} disabled={shown}>Check my guess</button>
          <Link className="text-link" href="/projects/biotherax">Read the research</Link>
        </div>
      </div>
    </article>
  );
}
