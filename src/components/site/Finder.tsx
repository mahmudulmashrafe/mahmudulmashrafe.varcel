"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";

export interface FinderItem {
  slug: string;
  title: string;
  summary: string;
  stack: string[];
  domain: string;
  categories: string[];
}

export function Finder({ items, categories, tools }: { items: FinderItem[]; categories: { id: string; label: string }[]; tools: string[] }) {
  const [text, setText] = useState("");
  const [cat, setCat] = useState("all");
  const [all, setAll] = useState(false);

  const found = useMemo(() => {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    return items.filter((p) => {
      const hay = `${p.title} ${p.summary} ${p.stack.join(" ")} ${p.domain}`.toLowerCase();
      return (cat === "all" || p.categories.includes(cat)) && words.every((w) => hay.includes(w));
    });
  }, [items, text, cat]);
  const busy = text !== "" || cat !== "all";
  const list = all || busy ? found : found.slice(0, 8);

  return (
    <div className="finder">
      <div className="finder-tools">
        <label className="search">
          <Search size={20} aria-hidden />
          <span className="sr">Search projects</span>
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Try Python, maps or health" />
        </label>
        <div className="chips" role="group" aria-label="Kind of project">
          {categories.map((c) => (
            <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.label}</button>
          ))}
        </div>
        <div className="chips quiet" role="group" aria-label="Built with">
          <span>Built with</span>
          {tools.map((t) => (
            <button key={t} type="button" aria-pressed={text.toLowerCase() === t.toLowerCase()} onClick={() => setText(text.toLowerCase() === t.toLowerCase() ? "" : t)}>{t}</button>
          ))}
        </div>
      </div>
      <p className="sr" role="status">{found.length} projects</p>
      {list.length ? (
        <ul className="results">
          {list.map((p) => (
            <li key={p.slug}>
              <Link href={`/projects/${p.slug}`}>
                <h3>{p.title}</h3>
                <p>{p.summary}</p>
                <small>{p.stack.slice(0, 5).join(", ")}</small>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">Nothing matches that. <button type="button" className="text-link" onClick={() => { setText(""); setCat("all"); }}>Show every project</button></p>
      )}
      {!busy && !all && items.length > 8 && <button type="button" className="button ghost" onClick={() => setAll(true)}>Show all {items.length} projects</button>}
    </div>
  );
}
