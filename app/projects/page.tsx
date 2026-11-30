import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import ContentPage from "@/components/layout/ContentPage";
import { fixlensAssets as A } from "@/lib/fixlens-assets";
import "./projects.css";

export const metadata: Metadata = {
  title: "Projects",
  description: "Selected product design, UX research, and tangible interaction case studies by Ruizhe Lai.",
};

export default function ProjectsPage() {
  return (
    <ContentPage
      title="Selected work"
      intro="Exploring how thoughtful design and engineering make everyday experiences clearer — across digital products and physical prototypes."
    >
      <div className="project-grid">
        <article className="project-card project-fixlens">
          <Link href="/projects/fixlens" className="project-fixlens-link" aria-label="FixLens — Read the UX case study">
            <div className="project-cover project-fixlens-cover">
              <Image className="project-fixlens-dashboard" src={A.FX02.src} width={A.FX02.width} height={A.FX02.height} alt="FixLens property manager maintenance dashboard" unoptimized />
              <Image className="project-fixlens-phone" src={A.FX03.src} width={A.FX03.width} height={A.FX03.height} alt="FixLens renter Home screen" unoptimized />
              <small>UX RESEARCH · PRODUCT DESIGN · DEVELOPMENT</small>
            </div>
            <div className="project-caption"><h2>FixLens</h2><span>Read case study ↗</span></div>
            <p>Connecting rental maintenance, from first report to follow-up.</p>
          </Link>
        </article>

        <article className="project-card project-sippy">
          <Link href="/projects/sippy" className="project-sippy-link" aria-label="Sippy — Read the tangible interaction case study">
            <div className="project-cover project-sippy-cover">
              <Image src="/images/sippy/plush.webp" width={571} height={633} alt="Sippy's colourful plush body and coffee cup" unoptimized />
              <small>TANGIBLE INTERACTION · PHYSICAL COMPUTING</small>
            </div>
            <div className="project-caption"><h2>Sippy</h2><span>Read case study ↗</span></div>
            <p>A playful desktop companion exploring physical reminders during focused work.</p>
          </Link>
        </article>

        <article className="project-card">
          <div className="project-cover cover-2" aria-hidden="true">
            <span>W</span>
            <small>IN DEVELOPMENT</small>
          </div>
          <div className="project-caption"><h2>WillDo</h2><span>Case study coming soon</span></div>
          <p>Currently in active development.</p>
        </article>
      </div>
    </ContentPage>
  );
}
