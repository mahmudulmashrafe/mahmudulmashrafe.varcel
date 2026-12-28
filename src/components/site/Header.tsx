"use client";

import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { navItems, site } from "@/content/site";
import { ThemeButton } from "./ThemeButton";

export function Header() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  return (
    <header className="header" data-open={open}>
      <a className="skip" href="#main">Skip to content</a>
      <Link href="/#home" className="brand" onClick={() => setOpen(false)}>{site.name}</Link>
      <nav id="site-nav" className="nav" aria-label="Main">
        {navItems.map((n) => (
          <Link key={n.id} href={`/#${n.id}`} onClick={() => setOpen(false)}>{n.label}</Link>
        ))}
        <a href={site.vcard} target="_blank" rel="noreferrer">VCard</a>
      </nav>
      <div className="header-tools">
        <ThemeButton />
        <a className="button small" href={site.cv.path} download="MahmudulMashrafe_CV.pdf"><span className="wide-only">Get my&nbsp;</span>CV</a>
        <button type="button" className="icon-button menu-button" aria-expanded={open} aria-controls="site-nav" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>
          {open ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
        </button>
      </div>
    </header>
  );
}
