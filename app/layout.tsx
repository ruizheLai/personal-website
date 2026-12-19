import type { Metadata } from "next";
import PageTransitionProvider from "@/components/workspace/PageTransitionProvider";
import CustomCursor from "@/components/layout/CustomCursor";
import Header from "@/components/layout/Header";
import "./globals.css";

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
const siteUrl = new URL(host ? `https://${host}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: { default: "Ruizhe Lai — Product Designer & Builder", template: "%s — Ruizhe Lai" },
  description: "Product Designer & Builder in Melbourne. Explore an interactive 3D workspace, UX case studies, and playful physical prototypes.",
  openGraph: {
    type: "website",
    siteName: "Ruizhe Lai",
    title: "Ruizhe Lai — Product Designer & Builder",
    description: "Explore Ruizhe Lai's interactive 3D workspace, design process, and selected projects.",
    images: [{ url: "/images/workspace_v3_preview.png", width: 1600, height: 1067, alt: "Ruizhe Lai's interactive 3D workspace" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Ruizhe Lai — Product Designer & Builder",
    description: "Explore Ruizhe Lai's interactive 3D workspace, design process, and selected projects.",
    images: ["/images/workspace_v3_preview.png"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main-content">Skip to content</a>
        <PageTransitionProvider>
          <Header />
          {children}
        </PageTransitionProvider>
        <CustomCursor />
      </body>
    </html>
  );
}
