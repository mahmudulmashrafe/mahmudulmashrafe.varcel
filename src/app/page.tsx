import type { Metadata } from "next";
import { EegDemo } from "@/components/demos/EegDemo";
import { PaddyDemo } from "@/components/demos/PaddyDemo";
import { PatientsDemo } from "@/components/demos/PatientsDemo";
import { Contact } from "@/components/site/Contact";
import { Finder } from "@/components/site/Finder";
import { Island } from "@/components/world/Island";
import { education, experience, skills } from "@/content/profile";
import { categories, projects, shortTitle } from "@/content/projects";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: "Mahmudul Mashrafe",
  description: site.description,
  keywords: [...site.seo.keywords],
  alternates: {
    canonical: site.seo.siteUrl,
  },
  openGraph: {
    title: "Mahmudul Mashrafe",
    description: site.description,
    url: site.seo.siteUrl,
    siteName: "Mahmudul Mashrafe",
    locale: "en_US",
    type: "profile",
    images: [
      {
        url: site.shareImage,
        width: 1200,
        height: 630,
        alt: `${site.name} — Data Science & Product Analyst Portfolio`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Mahmudul Mashrafe",
    description: site.description,
    creator: "@iammashrafe",
    site: "@iammashrafe",
    images: [site.shareImage],
  },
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

export default function HomePage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${site.seo.siteUrl}/#person`,
        name: "Mahmudul Mashrafe",
        givenName: "Mahmudul",
        familyName: "Mashrafe",
        alternateName: ["MM", "Mashrafe", "iammashrafe", "MD Mahmudul Mashrafe"],
        url: site.seo.siteUrl,
        image: `${site.seo.siteUrl}${site.photo.src}`,
        jobTitle: "Junior Product Analyst",
        description:
          "Data Science graduate from United International University (UIU) and Junior Product Analyst at bdjobs.com limited, specializing in machine learning, healthcare AI, EEG signal processing, and product analytics in Dhaka, Bangladesh.",
        disambiguatingDescription:
          "Mahmudul Mashrafe is a Bangladeshi Data Science researcher, Junior Product Analyst at bdjobs.com limited, and UIU alumnus specializing in healthcare AI, EEG migraine classification, and product analytics.",
        worksFor: {
          "@type": "Organization",
          name: "bdjobs.com Limited",
          url: "https://www.bdjobs.com",
          sameAs: "https://www.linkedin.com/company/bdjobs-com-ltd-/",
        },
        alumniOf: {
          "@type": "CollegeOrUniversity",
          name: "United International University",
          alternateName: "UIU",
          url: "https://www.uiu.ac.bd",
          sameAs: "https://en.wikipedia.org/wiki/United_International_University",
        },
        hasCredential: [
          {
            "@type": "EducationalOccupationalCredential",
            credentialCategory: "degree",
            name: "Bachelor of Science in Data Science",
            recognizedBy: {
              "@type": "CollegeOrUniversity",
              name: "United International University",
            },
          },
        ],
        nationality: {
          "@type": "Country",
          name: "Bangladesh",
        },
        address: {
          "@type": "PostalAddress",
          addressLocality: "Dhaka",
          addressRegion: "Dhaka Division",
          postalCode: "1230",
          addressCountry: "BD",
        },
        email: site.email.address,
        telephone: site.phone.display,
        sameAs: [
          site.socials.linkedin,
          site.socials.github,
          site.socials.x,
          site.socials.instagram,
          site.socials.facebook,
        ],
        knowsAbout: [
          "Mahmudul Mashrafe",
          "Data Science",
          "Machine Learning",
          "Artificial Intelligence",
          "Healthcare AI",
          "EEG Signal Processing",
          "Brain-Computer Interface",
          "Closed Loop Wearable Systems",
          "Binaural Beat Entrainment",
          "EEGNet",
          "MNE Python",
          "Functional Connectivity",
          "Product Analytics",
          "User Experience Evaluation",
          "Recruitment Technology",
          "Deep Learning",
          "Transfer Learning",
          "Python",
          "CatBoost",
          "TreeSHAP",
          "BioTheraX",
          "Multi-Omics Machine Learning",
          "Precision Oncology",
          "Natural Language Processing",
          "Computer Vision",
          "Explainable AI",
          "Predictive Modeling",
          "Feature Engineering",
          "Apache Airflow",
          "bdjobs.com Limited",
          "United International University",
        ],
        knowsLanguage: [
          { "@type": "Language", "name": "English", "alternateName": "en" },
          { "@type": "Language", "name": "Bengali", "alternateName": "bn" },
        ],
      },
      {
        "@type": "WebSite",
        "@id": `${site.seo.siteUrl}/#website`,
        url: site.seo.siteUrl,
        name: "Mahmudul Mashrafe",
        alternateName: [
          "Mahmudul Mashrafe Portfolio",
          "Mahmudul Mashrafe Official Website",
          "mahmudulmashrafe.com",
        ],
        description: site.description,
        inLanguage: "en-US",
        publisher: {
          "@id": `${site.seo.siteUrl}/#person`,
        },
      },
      {
        "@type": "ProfilePage",
        "@id": `${site.seo.siteUrl}/#profilepage`,
        url: site.seo.siteUrl,
        name: "Mahmudul Mashrafe — Portfolio & Research",
        isPartOf: {
          "@id": `${site.seo.siteUrl}/#website`,
        },
        mainEntity: {
          "@id": `${site.seo.siteUrl}/#person`,
        },
        description: site.description,
        inLanguage: "en-US",
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Island />

      <section id="research" className="section" aria-labelledby="research-title">
        <h2 id="research-title">Try my research</h2>
        <div className="demos">
          <EegDemo />
          <PaddyDemo />
          <PatientsDemo />
        </div>
      </section>

      <section id="projects" className="section" aria-labelledby="projects-title">
        <h2 id="projects-title">Find a project</h2>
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

      <Contact />
    </>
  );
}
