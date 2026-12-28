import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getProject, projects, shortTitle } from "@/content/projects";
import { site } from "@/content/site";

export async function generateStaticParams() {
  return projects.map((p) => ({
    slug: p.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project) {
    return {
      title: `Project Not Found | ${site.name}`,
    };
  }
  const title = `${project.title} — ${project.domain.split(" / ")[0]}`;
  const projectKeywords = [
    project.title,
    project.fullTitle,
    `${project.title} Mahmudul Mashrafe`,
    `${site.name} ${project.domain}`,
    ...project.stack,
    "Mahmudul Mashrafe",
    "Data Science Research",
    "Machine Learning Project",
    "Mahmudul Mashrafe UIU",
  ];

  return {
    title,
    description: project.summary,
    keywords: projectKeywords,
    authors: [{ name: site.name, url: site.seo.siteUrl }],
    creator: site.name,
    publisher: site.name,
    alternates: {
      canonical: `${site.seo.siteUrl}/projects/${project.slug}`,
    },
    openGraph: {
      title,
      description: project.summary,
      type: "article",
      url: `${site.seo.siteUrl}/projects/${project.slug}`,
      siteName: site.name,
      images: [
        {
          url: site.shareImage,
          width: 1200,
          height: 630,
          alt: `${project.title} — ${site.name}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: project.summary,
      creator: "@iammashrafe",
      site: "@iammashrafe",
      images: [site.shareImage],
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const p = getProject(slug);
  if (!p) {
    notFound();
  }

  const idx = projects.findIndex((x) => x.slug === p.slug);
  const prev = projects[(idx - 1 + projects.length) % projects.length] ?? p;
  const next = projects[(idx + 1) % projects.length] ?? p;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": p.github ? "SoftwareSourceCode" : "ScholarlyArticle",
    name: p.fullTitle,
    headline: p.title,
    description: p.summary,
    url: `${site.seo.siteUrl}/projects/${p.slug}`,
    author: {
      "@type": "Person",
      name: site.name,
      url: site.seo.siteUrl,
    },
    publisher: {
      "@type": "Person",
      name: site.name,
      url: site.seo.siteUrl,
    },
    inLanguage: "en-US",
    about: p.domain,
    keywords: p.stack.join(", "),
    ...(p.github ? { codeRepository: p.github, programmingLanguage: p.stack } : {}),
  };

  return (
    <article className="project">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <header>
        <Link href="/#projects" className="text-link">All projects</Link>
        <h1 data-long={p.fullTitle.length > 70}>{p.fullTitle}</h1>
        <p className="lead">{p.overview}</p>
        <div className="row">
          {p.github && <a className="button" href={p.github} target="_blank" rel="noreferrer">See the code on GitHub</a>}
          {p.paperUrl && <a className="button" href={p.paperUrl} target="_blank" rel="noreferrer">Read the paper</a>}
          {!p.github && !p.paperUrl && <p className="note">The code for this one is private.</p>}
        </div>
      </header>

      {p.results && (
        <section aria-labelledby="results" className="facts">
          <h2 id="results" className="sr">{p.results.heading}</h2>
          <dl>
            {p.results.metrics.map((m) => (
              <div key={m.label}><dt>{m.label}</dt><dd>{m.value}</dd></div>
            ))}
          </dl>
          {(p.results.note || p.notice) && <p className="note">{p.results.note} {p.notice}</p>}
        </section>
      )}

      <div className="project-body">
        <Part title="The problem"><p>{p.problem}</p></Part>
        <Part title="The approach"><p>{p.approach}</p></Part>
        <Part title={p.kind === "research" ? "Method" : "What it does"}>
          <ul>{p.methodology.map((m) => <li key={m}>{m}</li>)}</ul>
        </Part>
        {p.details.map((d) => (
          <Part key={d.heading} title={d.heading}>
            {d.ordered ? <ol>{d.items.map((x) => <li key={x}>{x}</li>)}</ol> : <ul>{d.items.map((x) => <li key={x}>{x}</li>)}</ul>}
          </Part>
        ))}
        <Part title="Built with"><p>{p.stack.join(", ")}</p></Part>
      </div>

      <nav aria-label="More projects" className="project-nav">
        <Link href={`/projects/${prev.slug}`}><span>Previous</span>{shortTitle(prev)}</Link>
        <Link href={`/projects/${next.slug}`}><span>Next</span>{shortTitle(next)}</Link>
      </nav>
    </article>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      <div>{children}</div>
    </section>
  );
}
