"use client";

import Image from "next/image";
import { ImageZoomProvider, useImageZoom } from "./NaturalImageZoom";
import {
  useEffect,
  useRef,
  type MouseEvent,
  type ReactNode,
} from "react";

export type CaseStudyAsset = {
  src: string;
  width: number;
  height: number;
  alt: string;
  title?: string;
};

function ExpandIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5" />
      <path d="m3 3 6 6m12-6-6 6M3 21l6-6m12 6-6-6" />
    </svg>
  );
}

/** Enhancements are opt-in: server-rendered content stays visible without JS. */
export function CaseStudyExperience({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !("IntersectionObserver" in window)) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const selector = "[data-fx-motion], [data-fx-reveal]";
    const targets = new Set<HTMLElement>();
    const staggerStyles = new Map<HTMLElement, { value: string; priority: string }>();
    let observer: IntersectionObserver | null = null;
    let disposed = false;

    const reveal = (target: HTMLElement) => {
      target.classList.add("fx-revealed");
      observer?.unobserve(target);
    };

    const prepareStagger = (target: HTMLElement) => {
      if (target.dataset.fxMotion !== "comparison" && target.dataset.fxMotion !== "research") return;
      // Explicit direct children keep image rotations, layout wrappers and nested groups independent.
      Array.from(target.children).forEach((child, index) => {
        if (!(child instanceof HTMLElement) || !child.hasAttribute("data-fx-motion-item")) return;
        if (!staggerStyles.has(child)) {
          staggerStyles.set(child, {
            value: child.style.getPropertyValue("--fx-motion-delay"),
            priority: child.style.getPropertyPriority("--fx-motion-delay"),
          });
        }
        child.style.setProperty("--fx-motion-delay", Math.min(index, 3) * 90 + "ms");
      });
    };

    const register = (target: HTMLElement) => {
      prepareStagger(target);
      if (targets.has(target)) return;
      targets.add(target);
      if (preference.matches) reveal(target);
      else if (!target.classList.contains("fx-revealed")) observer?.observe(target);
    };

    const configure = () => {
      observer?.disconnect();
      observer = null;
      root.classList.remove("fx-motion-ready");

      // Complete rather than replay if the preference changes during a reveal.
      if (preference.matches) {
        targets.forEach(reveal);
        return;
      }
      observer = new IntersectionObserver(
        (entries) => {
          if (disposed || preference.matches) return;
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            reveal(entry.target as HTMLElement);
          });
        },
        { threshold: 0.04, rootMargin: "0px 0px -24px 0px" },
      );
      targets.forEach((target) => {
        if (!target.classList.contains("fx-revealed")) observer?.observe(target);
      });
      root.classList.add("fx-motion-ready");
    };

    root.querySelectorAll<HTMLElement>(selector).forEach(register);
    configure();

    // A keyboard user must never focus an invisible control in a pending composition.
    const onFocus = (event: FocusEvent) => {
      let node = event.target instanceof HTMLElement ? event.target : null;
      while (node && node !== root) {
        if (targets.has(node)) reveal(node);
        node = node.parentElement;
      }
    };
    root.addEventListener("focusin", onFocus);

    // Supports content mounted inside existing disclosure/gallery compositions.
    const mutations = "MutationObserver" in window ? new MutationObserver((records) => {
      if (disposed) return;
      records.forEach((record) => {
        if (record.target instanceof HTMLElement && targets.has(record.target)) prepareStagger(record.target);
        record.removedNodes.forEach((node) => {
          if (!(node instanceof HTMLElement)) return;
          [node, ...Array.from(node.querySelectorAll<HTMLElement>(selector))].forEach((target) => {
            if (root.contains(target)) return;
            observer?.unobserve(target);
            targets.delete(target);
          });
        });
        record.addedNodes.forEach((node) => {
          if (!(node instanceof HTMLElement)) return;
          if (node.matches(selector)) register(node);
          node.querySelectorAll<HTMLElement>(selector).forEach(register);
        });
      });
    }) : null;
    mutations?.observe(root, { childList: true, subtree: true });
    preference.addEventListener("change", configure);
    return () => {
      disposed = true;
      observer?.disconnect();
      mutations?.disconnect();
      preference.removeEventListener("change", configure);
      root.removeEventListener("focusin", onFocus);
      root.classList.remove("fx-motion-ready");
      staggerStyles.forEach(({ value, priority }, target) => {
        if (value) target.style.setProperty("--fx-motion-delay", value, priority);
        else target.style.removeProperty("--fx-motion-delay");
      });
      targets.clear();
    };
  }, []);

  return <ImageZoomProvider><div className="fx-experience" ref={rootRef}>{children}</div></ImageZoomProvider>;
}

export function AssetFigure({
  asset,
  caption,
  className = "",
  priority = false,
  sizes = "(max-width: 767px) calc(100vw - 40px), (max-width: 1100px) 44vw, 640px",
}: {
  asset: CaseStudyAsset;
  caption?: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  const open = useImageZoom();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!open || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open({ asset, caption, opener: event.currentTarget });
  };

  return (
    <figure className={"fx-figure " + className} data-presentation={asset.width === 390 && asset.height >= 800 ? "phone" : undefined}>
      <a
        className="fx-image-link"
        href={asset.src}
        onClick={handleClick}
        aria-label={"Enlarge " + (asset.title || asset.alt)}
        aria-haspopup={open ? "dialog" : undefined}
      >
        <Image
          className="fx-image"
          src={asset.src}
          width={asset.width}
          height={asset.height}
          alt={asset.alt}
          style={{ aspectRatio: asset.width + " / " + asset.height }}
          sizes={sizes}
          fetchPriority={priority ? "high" : undefined}
          loading={priority ? "eager" : "lazy"}
          unoptimized
        />
        <span className="fx-image-expand" aria-hidden="true"><ExpandIcon /></span>
      </a>
      {caption && <figcaption className="fx-caption">{caption}</figcaption>}
    </figure>
  );
}
