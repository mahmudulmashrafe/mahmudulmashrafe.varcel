import { site } from "@/content/site";

const links = [
  ["LinkedIn", site.socials.linkedin],
  ["GitHub", site.socials.github],
  ["X", site.socials.x],
  ["Instagram", site.socials.instagram],
  ["Facebook", site.socials.facebook],
  ["VCard", site.vcard],
] as const;

export function Footer() {
  return (
    <footer className="footer">
      <p>© {new Date().getFullYear()} {site.name}, {site.location.short}</p>
      <nav aria-label="Social profiles">
        {links.map(([name, href]) => (
          <a key={name} href={href} target="_blank" rel="noreferrer me">{name}</a>
        ))}
      </nav>
    </footer>
  );
}
