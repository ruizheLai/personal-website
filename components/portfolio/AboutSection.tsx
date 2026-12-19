import Image from "next/image";
import { initialPose } from "./cinematic/timeline";

const capabilities = [
  ["Understand the Problem", "Break down complex challenges and identify meaningful problems to solve."],
  ["Research the People", "Understand users, behaviours and needs through research."],
  ["Design the Experience", "Translate insights into intuitive flows, interactions and interfaces."],
  ["Build & Iterate", "I use AI to prototype ideas quickly, then test with people to see what actually helps."],
] as const;

const whitePoint = Array.from({ length: 65 }, (_, index) => {
  const value = index / 64;
  return Math.min(1, value + Math.max(0, value - 0.89) * 0.3).toFixed(4);
}).join(" ");

export function AboutWhiteFilter() {
  return (
    <svg className="pn-filters" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        <filter id="pn-white" colorInterpolationFilters="sRGB">
          <feComponentTransfer>
            <feFuncR type="table" tableValues={whitePoint} />
            <feFuncG type="table" tableValues={whitePoint} />
            <feFuncB type="table" tableValues={whitePoint} />
          </feComponentTransfer>
        </filter>
      </defs>
    </svg>
  );
}

function Still({ name }: { name: string }) {
  return <Image className="ph-still" src={`/images/phase5h/${name}.webp`} alt="" width={940} height={940} unoptimized />;
}

export function AboutSection() {
  return (
    <article className="ph-about">
      <div className="ph-screen" aria-hidden="true">
        <div className="pl-media">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={initialPose} width={768} height={768} alt="" />
          <video muted playsInline preload="none" />
        </div>
      </div>
      <div className="ph-copy">
        <section data-copy="education">
          <Still name="education" />
          <h2>01. Education</h2>
          <dl className="ph-list pn-education">
            <div data-step="0">
              <dt>Bachelor of Design</dt>
              <dd>University of Melbourne</dd>
              <dd className="pn-date">2022 – 2025</dd>
            </div>
            <div data-step="1">
              <dt>Master of Information Technology</dt>
              <dd>University of Melbourne</dd>
              <dd className="pn-date">2025 – 2027</dd>
            </div>
          </dl>
        </section>
        <section data-copy="capabilities">
          <Still name="capabilities" />
          <h2>02. Design Philosophy</h2>
          <ol className="ph-list">
            {capabilities.map(([title, text], index) => (
              <li data-step={index} key={title}>
                <span aria-hidden="true">0{index + 1}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
        <section data-copy="interests">
          <Still name="interests" />
          <h2>03. Personal Interests</h2>
          <ul className="ph-interests">
            {["Football", "Basketball", "Running", "Cycling"].map(interest => (
              <li key={interest}>{interest}</li>
            ))}
          </ul>
        </section>
      </div>
    </article>
  );
}
