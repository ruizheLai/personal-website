"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

const EMAIL = "bradleylai6@gmail.com";
const GITHUB_URL = "https://github.com/ruizheLai";

function Icon({ name }: { name: string }) {
  return <Image src={`/images/phase5e/icons/${name}.svg`} width={24} height={24} alt="" unoptimized />;
}

export function ContactSection() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setCopied(true);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = `mailto:${EMAIL}`;
    }
  };

  return (
    <article className="pd-contact pe-contact">
      <div className="pe-phone" role="region" aria-label="Quick contact shortcuts">
        <div className="pe-phone-status" aria-hidden="true">
          <span>10:08</span>
          <span>
            <Icon name="reception-4" />
            <Icon name="wifi" />
            <Icon name="battery-full" />
          </span>
        </div>

        <div className="pe-phone-card">
          <span className="pe-phone-dot" aria-hidden="true" />
          <div>
            <strong>Ruizhe Lai</strong>
            <span>Product Designer &amp; Builder</span>
            <small>Melbourne · Open to new projects</small>
          </div>
        </div>

        <div className="pe-phone-actions">
          <a className="pe-app-link" href={`mailto:${EMAIL}`}>
            <span className="pe-icon pe-icon-envelope-fill" aria-hidden="true">
              <Icon name="envelope-fill" />
            </span>
            <span>Email</span>
          </a>
          <a
            className="pe-app-link"
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="pe-icon pe-icon-github" aria-hidden="true">
              <Icon name="github" />
            </span>
            <span>GitHub</span>
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>

        <div className="pe-home-line" aria-hidden="true" />
      </div>

      <div className="pd-contact-copy">
        <p className="pc-eyebrow">Contact</p>
        <h2>Stay in touch.</h2>
        <p>Have something in mind? I&apos;d love to hear about it.</p>

        <div className="po-email-row">
          <a className="po-email-link" href={`mailto:${EMAIL}`}>
            {EMAIL}
          </a>
          <button
            type="button"
            className="po-copy-btn"
            onClick={copyEmail}
            aria-live="polite"
          >
            {copied ? "Copied ✓" : "Copy"}
          </button>
        </div>

        <div className="pe-cta-row">
          <a
            className="pe-github"
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon name="github" />
            GitHub
            <span aria-hidden="true">↗</span>
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>

        <p className="pe-closing">Thanks for stopping by.</p>
      </div>
    </article>
  );
}
