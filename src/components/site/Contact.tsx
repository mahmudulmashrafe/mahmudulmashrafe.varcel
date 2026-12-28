"use client";

import { useState, type FormEvent } from "react";
import { site } from "@/content/site";
import { validateContact, type ContactErrors, type ContactInput } from "@/lib/contact";

const empty: ContactInput = { name: "", email: "", subject: "", message: "" };

export function Contact() {
  const [values, setValues] = useState(empty);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [copied, setCopied] = useState(false);

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if ((new FormData(e.currentTarget).get("_honey") as string)?.length) return;
    const r = validateContact(values);
    if (!r.ok) {
      setErrors(r.errors);
      document.getElementById(`contact-${Object.keys(r.errors)[0]}`)?.focus();
      return;
    }
    setErrors({});
    setStatus("sending");
    try {
      const res = await fetch(site.contactEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ ...r.data, _subject: `[Portfolio Inquiry] ${r.data.subject} — ${r.data.name}`, _template: "table", _captcha: "false" }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStatus("sent");
      setValues(empty);
    } catch {
      setStatus("error");
    }
  }

  const field = (k: keyof ContactInput, label: string, props: { type?: string; autoComplete?: string } = {}) => {
    const shared = {
      id: `contact-${k}`, name: k, value: values[k], "aria-invalid": Boolean(errors[k]), "aria-describedby": errors[k] ? `contact-${k}-error` : undefined, required: true,
      onChange: (e: { target: { value: string } }) => { setValues((v) => ({ ...v, [k]: e.target.value })); setErrors((er) => ({ ...er, [k]: undefined })); if (status !== "sending") setStatus("idle"); },
    };
    return (
      <div className={`field field-${k}`}>
        <label htmlFor={shared.id}>{label}</label>
        {k === "message" ? <textarea rows={4} {...shared} /> : <input type="text" {...props} {...shared} />}
        {errors[k] && <p id={`contact-${k}-error`} className="field-error">{errors[k]}</p>}
      </div>
    );
  };

  return (
    <section id="contact" className="contact" aria-labelledby="contact-title">
      <div className="contact-text">
        <h2 id="contact-title">Write to me</h2>
        <p>For a product role, a research idea or an app. I usually answer within a day.</p>
        <p className="contact-lines">
          <a href={site.email.mailto}>{site.email.address}</a>
          <button type="button" className="text-link" onClick={() => navigator.clipboard.writeText(site.email.address).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }, () => {})}>{copied ? "Copied" : "Copy"}</button>
          <br />
          <a href={site.phone.href}>{site.phone.display}</a>
        </p>
      </div>
      <form action={`https://formsubmit.co/${site.email.address}`} method="POST" onSubmit={send} noValidate>
        <input type="hidden" name="_captcha" value="false" />
        <input type="hidden" name="_template" value="table" />
        <input type="hidden" name="_next" value={`${site.seo.siteUrl}/thanks`} />
        <input type="text" name="_honey" hidden tabIndex={-1} autoComplete="off" />
        {field("name", "Your name", { autoComplete: "name" })}
        {field("email", "Your email", { type: "email", autoComplete: "email" })}
        {field("subject", "Subject")}
        {field("message", "Message")}
        <div className="row">
          <button type="submit" className="button light" disabled={status === "sending"}>{status === "sending" ? "Sending" : "Send message"}</button>
          <p role="status">
            {status === "sent" && "Message sent. I will write back soon."}
            {status === "error" && <>The message didn’t go through. Please email me at {site.email.address}.</>}
          </p>
        </div>
      </form>
    </section>
  );
}
