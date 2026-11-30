import Image from "next/image";
import Link from "next/link";
import { fixlensAssets } from "@/lib/fixlens-assets";

function FixLensRoom() {
  return (
    <Link className="pc-room pc-fixlens pe-fixlens" href="/projects/fixlens" aria-label="Read the FixLens UX case study">
      <div className="pc-screens">
        {[
          { asset: fixlensAssets.FX02, label: "Property manager", className: "pc-manager" },
          { asset: fixlensAssets.FX03, label: "Renter", className: "pc-renter" },
        ].map(({ asset, label, className }) => (
          <figure className={className} key={label}>
            <Image src={asset.src} width={asset.width} height={asset.height} alt={asset.alt} unoptimized />
            <figcaption>{label}</figcaption>
          </figure>
        ))}
      </div>
      <span className="pf-case-cta" aria-hidden="true">
        Read case study <span>↗</span>
      </span>
    </Link>
  );
}

function SippyRoom() {
  return (
    <article className="pc-room pc-sippy">
      <Link href="/projects/sippy" className="pc-sippy-link" aria-label="Read the Sippy tangible interaction case study">
        <div className="pc-sippy-stage">
          <Image src="/images/sippy/plush.webp" width={571} height={633} alt="Sippy's original plush prototype with expressive eyes and a cup" unoptimized />
        </div>
        <span className="pf-case-cta" aria-hidden="true">
          Read case study <span>↗</span>
        </span>
      </Link>
    </article>
  );
}

function WillDoRoom() {
  return (
    <article className="pc-room pc-willdo">
      <div className="pc-type-frame">
        <p className="pf-wip-badge">
          <i aria-hidden="true" />
          In Development · Case study coming soon
        </p>
        <h2>WillDo</h2>
      </div>
    </article>
  );
}

const exhibition = [
  { name: "FixLens", caption: "Digital product", status: "live" as const, artwork: <FixLensRoom /> },
  { name: "Sippy", caption: "Tangible interaction", status: "live" as const, artwork: <SippyRoom /> },
  { name: "WillDo", caption: "In Development", status: "wip" as const, artwork: <WillDoRoom /> },
];

export function ProjectsSection() {
  return (
    <div className="pd-projects" aria-label="Projects">
      {exhibition.map(({ name, caption, status, artwork }, index) => (
        <section className={`pd-project${status === "wip" ? " pd-project-wip" : ""}`} data-project={index} key={name} aria-label={name}>
          <h2 className="pe-strip-heading">
            <span className="pd-project-strip pe-strip-static">
              <span>{name}</span>
              <small className={status === "wip" ? "pf-strip-wip" : undefined}>{caption}</small>
            </span>
            <button
              className="pd-project-strip pe-strip-control"
              type="button"
              data-project-jump={index}
              aria-expanded={index === 0}
              aria-controls={`pe-project-${index}`}
            >
              <span>{name}</span>
              <small className={status === "wip" ? "pf-strip-wip" : undefined}>
                {caption}
                {status === "live" && <span className="pf-strip-cue" aria-hidden="true"> ↗</span>}
              </small>
            </button>
          </h2>
          <div className="pd-project-body" id={`pe-project-${index}`} tabIndex={-1}>
            {artwork}
          </div>
        </section>
      ))}
    </div>
  );
}
