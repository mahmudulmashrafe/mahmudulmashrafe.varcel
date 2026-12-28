import type { Metadata, Viewport } from "next";
import { Anek_Bangla } from "next/font/google";
import "./globals.css";
import { site } from "@/content/site";
import { themeInitScript } from "@/lib/theme";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";

/** Drawn for Bangla and Latin together, with real width and weight axes. */
const font = Anek_Bangla({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#d3ebe6",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(site.seo.siteUrl),
  title: {
    default: "Mahmudul Mashrafe",
    template: `%s | Mahmudul Mashrafe`,
  },
  description: site.description,
  keywords: [...site.seo.keywords],
  authors: [{ name: site.name, url: site.seo.siteUrl }],
  creator: site.name,
  publisher: site.name,
  category: "technology",
  referrer: "origin-when-cross-origin",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  openGraph: {
    type: "profile",
    locale: "en_US",
    url: site.seo.siteUrl,
    title: "Mahmudul Mashrafe",
    description: site.description,
    siteName: "Mahmudul Mashrafe",
    firstName: "Mahmudul",
    lastName: "Mashrafe",
    username: "mahmudulmashrafe",
    gender: "male",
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
    images: [site.shareImage],
    creator: "@iammashrafe",
    site: "@iammashrafe",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  alternates: {
    canonical: site.seo.siteUrl,
  },
  icons: {
    icon: [
      { url: "/favicons/favicon.ico", sizes: "any" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: "/favicons/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className={font.variable}>
        <Header />
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
