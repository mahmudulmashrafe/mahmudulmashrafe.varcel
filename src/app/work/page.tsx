import type { Metadata } from "next";
import { Finder } from "@/components/site/Finder";
import { education, experience, skills } from "@/content/profile";
import { categories, projects, shortTitle } from "@/content/projects";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: "Projects and experience",
  description: "Every project by Mahmudul Mashrafe, with work experience, education and skills.",
  alternates: { canonical: `${site.seo.siteUrl}/work` },
};

const kinds: Record<string, string> = {
  all: "Everything",
  "research-health": "Health",
  "ml-cv": "Machine learning",
  "data-eng": "Data",
  "full-stack": "Web apps",
  iot: "Hardware",
};
const tools = ["Python", "TypeScript", "React", "MongoDB", "MySQL", "PHP", "Supabase"];

export default function WorkPage() {
  return (
    <div className="work">
      <section id="projects" className="section" aria-labelledby="projects-title">
        <h1 id="projects-title">Find a project</h1>
        <Finder
          items={projects.map((p) => ({ slug: p.slug, title: shortTitle(p), summary: p.summary, stack: p.stack, domain: p.domain, categories: p.categories }))}
          categories={categories.map((c) => ({ id: c.id, label: kinds[c.id] ?? c.label }))}
          tools={tools}
        />
      </section>

      <section id="about" className="section about" aria-labelledby="about-title">
        <img src={site.photo.src} alt={site.photo.alt} width={461} height={461} loading="lazy" />
        <div className="about-text">
          <h2 id="about-title">Hi, I’m Mashrafe</h2>
          <p>I’m a product analyst at bdjobs.com in Dhaka. I studied Computer Science and Engineering at United International University, majored in Data Science and finished with a CGPA of 3.95 out of 4.</p>
          <p>I like problems where a model has to be useful to someone: a patient, a farmer, a person looking for work.</p>
          <p className="open">{site.availability.label}.</p>
        </div>
        <ol className="life" aria-label="Work and education" id="experience">
          {experience.map((e) => (
            <li key={e.role} data-now={e.current}>
              <span>{e.period}</span>
              <div>
                <h3>{e.role}</h3>
                <p>{e.org}</p>
                <details>
                  <summary>What I {e.current ? "do" : "did"}</summary>
                  <ul>{e.items.map((x) => <li key={x}>{x}</li>)}</ul>
                </details>
              </div>
            </li>
          ))}
          {education.map((e, i) => (
            <li key={e.degree} id={i === 0 ? "education" : undefined}>
              <span>{e.period}</span>
              <div>
                <h3>{e.degree}</h3>
                <p>{e.institution}</p>
                <p>{e.scoreLabel} {e.score} of {e.scoreMax}</p>
              </div>
            </li>
          ))}
        </ol>
        <dl className="skills" id="skills">
          {skills.map((s) => (
            <div key={s.group}>
              <dt>{s.group}</dt>
              <dd>{s.items.join(", ")}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
