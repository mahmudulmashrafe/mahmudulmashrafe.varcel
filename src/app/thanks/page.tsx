import Link from "next/link";
import { site } from "@/content/site";

export const metadata = {
  title: `Thank You | ${site.name}`,
  description: `Thank you for your message. ${site.name} will respond to your inquiry shortly.`,
  robots: {
    index: false,
    follow: false,
  },
};

export default function ThanksPage() {
  return (
    <div className="project">
      <header>
        <h1>Message received</h1>
        <p className="lead">Thank you for writing. I will get back to you soon.</p>
        <div className="row"><Link href="/" className="button">Back to the island</Link></div>
      </header>
    </div>
  );
}
