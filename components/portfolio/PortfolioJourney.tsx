import { AboutSection, AboutWhiteFilter } from "./AboutSection";
import { ContactSection } from "./ContactSection";
import Journey from "./Journey";
import { ProjectsSection } from "./ProjectsSection";
import "./portfolio.css";

export default function PortfolioJourney() {
  return (
    <div className="pf-portfolio">
      <AboutWhiteFilter />
      <Journey
        about={<AboutSection />}
        projects={<ProjectsSection />}
        contact={<ContactSection />}
      />
    </div>
  );
}
