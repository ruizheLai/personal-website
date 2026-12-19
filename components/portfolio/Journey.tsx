"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import WorkspaceHero from "@/components/workspace/WorkspaceHero";
import type { JourneyDriver } from "@/components/workspace/journey";
import type { InteractionId } from "@/lib/workspace-config";
import { createCinematic } from "./cinematic/controller";
import { topNavigationPlan, workspaceObjectNavigation } from "./cinematic/navigation";
import { glide, projectCurves, projectStops } from "./cinematic/rhythm";
import { cinematicPlan, deskStop, finalPose, initialPose, refinedChapters, refinedHeight, refinedLanding } from "./cinematic/timeline";

const CINEMATIC_QUERY = "(min-width: 900px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)";
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};

type Destination = InteractionId | "home" | "hero";

const RAIL_STOPS = [
  { id: "home" as const, label: "Workspace" },
  { id: "projects" as const, label: "Projects" },
  { id: "about" as const, label: "About" },
  { id: "contact" as const, label: "Contact" },
];

function Words({ children }: { children: string }) {
  return children.split(" ").map((word, i) => (
    <span key={i}>{i > 0 && " "}<span data-word="">{word}</span></span>
  ));
}

export default function Journey({ about, projects, contact }: { about: ReactNode; projects: ReactNode; contact: ReactNode }) {
  const chapters = refinedChapters;
  const jump = useRef<(index: number) => void>(() => {});
  const track = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const workspaceStatus = useRef<string>("loading");
  const portrait = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  const navigate = useRef<(id: Destination, fromObject?: boolean) => void>(() => {});
  const dimensions = useRef({ width: 0, height: 0, header: 0 });
  const crop = useRef<{ element: HTMLElement; reveal: number; opacity?: number } | null>(null);
  const handoff = useRef<{
    monitor: HTMLElement | null;
    phone: HTMLElement | null;
    phoneCenter: { x: number; y: number; width: number; height: number };
  } | null>(null);
  const characterGeometry = useRef<{ element: HTMLElement; x: number; y: number; size: number } | null>(null);
  const [locked, setLocked] = useState(false);
  const [bagFocused, setBagFocused] = useState(false);
  const [activeStop, setActiveStop] = useState<"home" | InteractionId>("home");

  const [driver] = useState<JourneyDriver>(() => ({
    pose: null,
    whiteWorkspace: true,
    projectedPortrait: true,
    portrait: { canvas: null, revision: 0, mode: "start", clip: 0, desiredClip: 0 },
    textures: [initialPose, "/images/phase5e/monitor.webp", "/images/phase5o/phone.webp", finalPose],
    project(id, rect) {
      if (id === "about" && driver.pose?.hero && portrait.current) {
        const img = portrait.current;
        const k = ease((1 - driver.pose.approach) / 0.26);
        const dx = rect.left + rect.width / 2 - img.offsetLeft - img.offsetWidth / 2;
        const dy = rect.top + rect.height / 2 + dimensions.current.header - img.offsetTop - img.offsetHeight / 2;
        const scale = rect.width / img.offsetWidth;
        img.style.transform = `translate(${dx*k}px,${dy*k}px) scale(${1+(scale-1)*k},${1+(scale*rect.height/rect.width-1)*k})`;
      }
      const active = crop.current;
      if (!active) return;
      const { width, height, header } = dimensions.current;
      if (active.opacity !== undefined) {
        active.element.style.opacity = String(active.opacity);
        if (id === "contact") active.element.style.setProperty("--contact-arrival", String(ease((active.reveal - 0.3) / 0.7)));
      }
      const k = 1 - active.reveal;
      if (id === "about" && characterGeometry.current) {
        const stage = characterGeometry.current;
        const sx = 1 + (rect.width / stage.size - 1) * k;
        const sy = 1 + (rect.height / stage.size - 1) * k;
        const x = (rect.left + rect.width / 2 - stage.x) * k;
        const y = (rect.top + rect.height / 2 - stage.y) * k;
        stage.element.style.transform = `translate(${x}px,${y}px) scale(${sx},${sy})`;
      }
      const mapped = handoff.current;
      if (id === "projects" && mapped?.monitor) {
        const sx = 1 + (rect.width / width - 1) * k;
        const sy = 1 + (rect.height / (height - header) - 1) * k;
        mapped.monitor.style.transform = `translate(${rect.left * k}px,${rect.top * k}px) scale(${sx},${sy})`;
      }
      if (id === "contact" && mapped?.phone) {
        const original = mapped.phoneCenter;
        if (original.width > 0 && original.height > 0) {
          const scale = 1 + (Math.min(rect.width / original.width, rect.height / original.height) - 1) * k;
          const x = (rect.left + rect.width / 2 - original.x) * k;
          const y = (rect.top + rect.height / 2 - original.y) * k;
          mapped.phone.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
        }
      }
      const inset = [rect.top, width - rect.left - rect.width, height - header - rect.top - rect.height, rect.left];
      active.element.style.clipPath = `inset(${inset.map(n => (Math.max(0, n) * k).toFixed(1) + "px").join(" ")} round ${((id === "about" ? 0 : 10) * k).toFixed(1)}px)`;
    },
  }));

  useEffect(() => {
    const root = track.current!;
    const view = viewport.current!;
    const header = nav.current!;
    const media = matchMedia(CINEMATIC_QUERY);
    const layers = chapters.map(item => view.querySelector<HTMLElement>("#" + item.id)!);
    const entries = Array.from(view.querySelectorAll<HTMLElement>(".pd-project"));
    const identity = view.querySelector<HTMLElement>(".portrait-hero")!;
    const film = identity.querySelector("video")!;
    // The figure reaches out at 0.75s and catches the falling copy at 1.6s.
    // Drive both directions from video time, including interrupted scrolls.
    const pieces = Array.from(identity.querySelectorAll<HTMLElement>("[data-word], .portrait-copy > a"));
    const collapse = pieces.map((element, i) => {
      const scatter = Math.sin(i * 17.37);
      const start = .13 + .135 * (1 - i / pieces.length) + .033 * scatter;
      const turn = Math.cos(i * 9.3) * 32;
      return { element, start, scatter, turn, last: -1 };
    });
    function collapseCopy(time: number) {
      for (const piece of collapse) {
        const t = clamp((time - piece.start) / .205);
        if (t === piece.last) continue;
        piece.last = t;
        const fall = t * t;
        const style = piece.element.style;
        style.transform = t > 0 && t < 1
          ? `translate3d(${(piece.scatter * 62 - 105) * fall}px,${fall * 42}vh,0) rotate(${piece.turn * t}deg)`
          : "";
        style.opacity = t ? String(1 - ease((t - .32) / .64)) : "";
      }
    }

    function measurePortrait() {
      const art = portrait.current;
      if (!art?.offsetWidth) return;
      driver.heroBounds = {
        x: art.offsetLeft + art.offsetWidth / 2,
        y: art.offsetTop + art.offsetHeight / 2 - header.offsetHeight,
        width: art.offsetWidth,
      };
    }
    const workspace = view.querySelector<HTMLElement>(".pc-workspace")!;
    const character = view.querySelector<HTMLElement>(".ph-screen");
    const copy = Array.from(view.querySelectorAll<HTMLElement>(".ph-copy section"));
    const cinematicSurface = view.querySelector<HTMLElement>(".pl-media");
    let cinematic: ReturnType<typeof createCinematic> | null = null;
    let navigationDestination: Destination | null = null;
    let workspaceBlocked = false;
    let copyKey = "";

    function paintChapter(chapter: string, step: number) {
      const key = chapter + step;
      if (copyKey === key) return;
      copyKey = key;
      for (const section of copy) {
        const active = section.dataset.copy === chapter;
        section.toggleAttribute("data-on", active);
        section.inert = !active;
        for (const line of section.querySelectorAll<HTMLElement>("[data-step]")) {
          const position = Number(line.dataset.step);
          line.toggleAttribute("data-on", active && position <= step);
          line.toggleAttribute("data-current", active && position === step);
          line.inert = !active || position > step;
        }
      }
    }

    const monitor = view.querySelector<HTMLElement>(".pd-projects");
    const phone = view.querySelector<HTMLElement>(".pe-phone");
    function resetHandoff(index: number) {
      if (index === 0 && character) character.style.transform = "";
      if (index === 1 && monitor) monitor.style.transform = "";
      if (index === 2 && phone) phone.style.transform = "";
    }

    const navigation = Array.from(header.querySelectorAll<HTMLAnchorElement>("a"));
    let frame = 0;
    let previousChapter = -1;
    let previousFocus = -1;
    let previousProject = -1;
    let previousStack = "";
    let previousApproach = -1;
    let previousReveal = -1;
    let offset = 0;
    let darkTheme = false;
    let previousIntro = -1;
    let flowObserver: IntersectionObserver | undefined;
    let flowBand = "";
    let focus: number | null = null;
    let projectFocus: number | null = null;
    let lastRawProgress = 0;
    let resizeTarget: number | null = null;
    let sampledScroll = window.scrollY;
    let scrollChanged = true;
    let snapPresentation = true;

    function setTheme(dark: boolean) {
      if (darkTheme === dark) return;
      darkTheme = dark;
      header.dataset.theme = dark ? "dark" : "light";
    }

    function watchFlow() {
      const start = dimensions.current.header + 2;
      const end = Math.max(0, window.innerHeight - start - 8);
      const band = media.matches ? "" : `-${start}px 0px -${end}px 0px`;
      if (band === flowBand) return;
      flowBand = band;
      flowObserver?.disconnect();
      if (!band) return;
      const regions = [identity, workspace, layers[1], layers[0], layers[2]];
      const coverage = new Map<Element, number>();
      flowObserver = new IntersectionObserver(records => {
        if (media.matches) return;
        records.forEach(record => coverage.set(record.target, record.intersectionRect.height));
        const ranked = regions.map(region => coverage.get(region) ?? 0);
        const largest = Math.max(...ranked);
        if (largest > 0) {
          const current = ranked.indexOf(largest);
          setTheme(current === 2 || current === 4);
          navigation.forEach(link => {
            if (link.hash === "#" + regions[current].id) link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
          });
        }
      }, { rootMargin: band, threshold: [0, 0.001, 0.004, 0.008, 0.016, 0.032] });
      regions.forEach(region => flowObserver?.observe(region));
    }

    function update(now: number) {
      frame = 0;
      if (!media.matches) return;
      const { height } = dimensions.current;
      if (resizeTarget !== null) {
        const target = offset + resizeTarget * height;
        resizeTarget = null;
        window.scrollTo({ top: target, behavior: "instant" });
        scrollChanged = true;
      }
      if (scrollChanged) sampledScroll = window.scrollY;
      scrollChanged = false;
      const y = sampledScroll;
      let rawProgress = (y - offset) / height;
      // A single large wheel delta should still land on each case study.
      const exhibition = chapters[1];
      if (!snapPresentation && !cinematic?.active && lastRawProgress >= exhibition.enter - .002 &&
          lastRawProgress < exhibition.leave && rawProgress > lastRawProgress) {
        const next = projectStops.slice(1).find((stop, i) =>
          lastRawProgress < exhibition.enter + projectCurves[i][1] &&
          rawProgress > exhibition.enter + stop);
        if (next !== undefined) {
          rawProgress = exhibition.enter + next;
          pin(rawProgress);
        }
      }
      lastRawProgress = rawProgress;
      const motion = cinematic?.sample(rawProgress, now, snapPresentation);
      if (cinematic?.active) queue();
      const progress = motion?.progress ?? rawProgress;
      snapPresentation = false;

      const index = chapters.findIndex(v => {
        if (motion && v.id === "about" && !motion.about) return false;
        return progress >= v.start && progress < v.end;
      });
      const visit = chapters[index];
      const passage = visit
        ? clamp(Math.min((progress - visit.start) / (visit.enter - visit.start), (visit.end - progress) / (visit.end - visit.leave)))
        : 0;
      const approach = motion?.about?.approach ?? glide(passage / 0.92);
      const reveal = motion?.about?.reveal ?? glide((passage - 0.67) / 0.33);

      if (driver.portrait) {
        const portraitMode = progress >= chapters[0].end ? "completed" : "start";
        if (driver.portrait.mode !== portraitMode) {
          driver.portrait.mode = portraitMode;
          driver.invalidate?.();
        }
        if (motion) {
          const { chapter, step, alpha, line } = motion.text;
          if (chapter + step !== copyKey) paintChapter(chapter, step);
          layers[0].style.setProperty("--pl-copy", String(alpha));
          layers[0].style.setProperty("--pl-line", String(line));
        }
        if (character) character.dataset.paint = reveal === 1 ? "full" : "handoff";
      }

      const revealChanged = reveal !== previousReveal;
      setTheme(index > 0 && reveal >= (darkTheme ? 0.62 : 0.72));
      const elapsed = clamp((progress - 0.013) / 0.974);
      const intro = 1 - elapsed;
      const introChanged = intro !== previousIntro;
      if (intro && identity.hidden) {
        identity.hidden = false;
        measurePortrait();
      }
      if (introChanged) {
        // Clip 1 closes its frame around the figure at frames 84–100.
        identity.style.setProperty("--film", elapsed && (film.readyState >= 2 || film.seeking) ? "1" : "0");
        collapseCopy(elapsed);
        identity.style.setProperty("--copy", String(1 - ease((elapsed - .075) / .1)));
        identity.style.setProperty("--wall", String(1 - ease((elapsed - .78) / .12)));
        identity.style.setProperty("--art", String(1 - ease((elapsed - .89) / .09)));
        identity.inert = intro < .99;
        identity.hidden = !intro;
        root.dataset.hero = String(intro > 0);
        if (intro === 1 && portrait.current) portrait.current.style.transform = "";
        previousIntro = intro;
      }

      const active = reveal > 0.98 && !(cinematic?.active && (index > 0 || cinematic.navigating)) ? index : -1;
      const switched = index !== previousChapter;
      const blockWorkspace = intro > 0 || index >= 0 || Boolean(cinematic?.navigating);
      if (workspaceBlocked !== blockWorkspace) {
        workspaceBlocked = blockWorkspace;
        setLocked(blockWorkspace);
      }

      if (switched) {
        if (previousChapter >= 0) {
          layers[previousChapter].style.opacity = "0";
          layers[previousChapter].style.clipPath = "";
          resetHandoff(previousChapter);
        }
        root.dataset.away = String(index >= 0);
        setActiveStop(index >= 0 ? chapters[index].id : "home");
        navigation.forEach((link, i) => {
          if (link.hash === "#" + (visit?.id ?? "home")) link.setAttribute("aria-current", "location");
          else link.removeAttribute("aria-current");
        });
        previousChapter = index;
      }

      if (active !== previousFocus) {
        layers.forEach((layer, i) => {
          layer.inert = i !== active;
        });
        root.dataset.destination = chapters[active]?.id ?? "";
        previousFocus = active;
      }

      if (visit && (switched || revealChanged)) {
        const layer = layers[index];
        const layerOpacity = motion?.about ? Number(reveal > 0) : index > 0 ? ease(reveal / 0.24) : reveal;
        const projected = reveal > 0 && reveal < 1 && Boolean(driver.invalidate);
        if (!projected) layer.style.opacity = String(layerOpacity);
        if (index === 2 && !projected) layer.style.setProperty("--contact-arrival", String(ease((reveal - 0.3) / 0.7)));
        if (!reveal || reveal === 1) {
          layer.style.clipPath = "";
          resetHandoff(index);
        }
        crop.current = reveal > 0 && reveal < 1 ? { element: layer, reveal, opacity: projected ? layerOpacity : undefined } : null;
        driver.portal = Boolean(crop.current);
      } else if (!visit) {
        crop.current = null;
        driver.portal = false;
      }

      if (introChanged || switched || approach !== previousApproach || (revealChanged && driver.portal)) {
        if (intro) driver.portal = true;
        driver.pose = intro ? { id: "about", approach: 1 - glide((elapsed - .71) / .29), hero: true } : visit ? { id: visit.id, approach } : null;
        driver.invalidate?.();
      }
      previousApproach = approach;
      previousReveal = reveal;

      if (index === 1 && reveal > 0) {
        const preservingProject = Boolean(cinematic?.navigating) && rawProgress >= chapters[1].enter && rawProgress <= chapters[1].leave;
        const exhibitionProgress = (preservingProject ? rawProgress : progress) - chapters[1].enter;
        const second = glide((exhibitionProgress - projectCurves[0][0]) / (projectCurves[0][1] - projectCurves[0][0]));
        const third = glide((exhibitionProgress - projectCurves[1][0]) / (projectCurves[1][1] - projectCurves[1][0]));
        const weights = [1 - second, second - third, third];
        const stack = weights.map(n => n.toFixed(3)).join("/");
        if (stack !== previousStack) {
          let preceding = 0;
          entries.forEach((entry, i) => {
            entry.style.setProperty("--share", weights[i].toFixed(3));
            entry.style.setProperty("--preceding", preceding.toFixed(3));
            preceding += weights[i];
          });
          previousStack = stack;
        }
        const project = weights.indexOf(Math.max(...weights));
        if (project !== previousProject) {
          entries.forEach((entry, i) => {
            entry.dataset.expanded = String(i === project);
            (entry.lastElementChild as HTMLElement).inert = i !== project;
            entry.querySelector("button")?.setAttribute("aria-expanded", String(i === project));
          });
          root.dataset.project = String(project);
          previousProject = project;
        }
        if (projectFocus === project && weights[project] > 0.999) {
          (entries[project].lastElementChild as HTMLElement).focus({ preventScroll: true });
          projectFocus = null;
        }
      }

      if (focus !== null && active === focus) {
        layers[focus].focus({ preventScroll: true });
        focus = null;
      }
    }

    function onScroll() {
      scrollChanged = true;
      queue();
    }

    function queue() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    function measure(retainProgress = true) {
      snapPresentation = true;
      scrollChanged = true;
      const oldHeight = dimensions.current.height;
      const extent = view.clientHeight;
      dimensions.current = { width: view.clientWidth, height: extent, header: header.offsetHeight };
      if (media.matches) measurePortrait();
      offset = root.getBoundingClientRect().top + scrollY;
      if (retainProgress && media.matches && oldHeight && oldHeight !== extent) {
        resizeTarget ??= lastRawProgress;
      }
      if (phone && media.matches) {
        handoff.current = {
          monitor,
          phone,
          phoneCenter: {
            x: phone.offsetLeft + phone.offsetWidth / 2,
            y: phone.offsetTop + phone.offsetHeight / 2,
            width: phone.offsetWidth,
            height: phone.offsetHeight,
          },
        };
      } else {
        handoff.current = null;
      }
      if (character && media.matches) {
        characterGeometry.current = {
          element: character,
          x: character.offsetLeft + character.offsetWidth / 2,
          y: character.offsetTop + character.offsetHeight / 2,
          size: Math.max(1, character.offsetWidth),
        };
      } else {
        characterGeometry.current = null;
      }
      watchFlow();
      queue();
    }

    function pin(position: number) {
      const top = Math.min(offset + position * dimensions.current.height, root.offsetHeight - dimensions.current.height + offset);
      if (Math.abs(scrollY - top) > 1) window.scrollTo({ top, behavior: "instant" });
      scrollChanged = true;
    }

    const changeLocation = (id: Destination, fromObject = false, push = true) => {

      const interrupted = cinematic?.navigating;
      if (push && interrupted && navigationDestination === id) return;
      const origin = (scrollY - offset) / dimensions.current.height;
      const canAnimate = origin >= .98 && Boolean(cinematic) && push && !interrupted && workspaceStatus.current === "ready";
      const natural = canAnimate && fromObject && id !== "home" && id !== "hero" ? workspaceObjectNavigation(origin, id) : undefined;
      const move = canAnimate && !natural && id !== "hero" ? topNavigationPlan(origin, id) : undefined;
      cinematic?.cancel();
      const index = chapters.findIndex(item => item.id === id);
      const hash = id === "home" || id === "hero" ? "" : `#${id}`;
      if (push && location.hash !== hash) {
        if (!interrupted) history.replaceState({ ...history.state, portfolioReturn: scrollY }, "");
        const url = hash || location.pathname + location.search;
        if (interrupted) history.replaceState(null, "", url);
        else history.pushState(null, "", url);
      }
      if (!media.matches) {
        const target = id === "hero" ? root : document.getElementById(id);
        target?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
        if (push) target?.focus({ preventScroll: true });
        return;
      }
      const landing = id === "hero" ? 0 : id === "about" ? refinedLanding : chapters[index]?.enter ?? deskStop;
      const y = Math.min(offset + landing * dimensions.current.height, root.offsetHeight - dimensions.current.height + offset);
      resizeTarget = null;
      focus = push && index >= 0 ? index : null;
      const navigationPlan = natural ?? move?.plan;
      if (navigationPlan && cinematic) {
        navigationDestination = id;
        cinematic.navigate(navigationPlan, natural ? 1 : move?.direction ?? -1, natural ? "workspace-object" : "top-navigation");
        queue();
        return;
      }
      lastRawProgress = (y - offset) / dimensions.current.height;
      snapPresentation = true;
      window.scrollTo({ top: y, behavior: "instant" });
      scrollChanged = true;
      if (push && (id === "home" || id === "hero")) root.focus({ preventScroll: true });
      queue();
    };

    navigate.current = changeLocation;
    jump.current = index => {
      if (!media.matches) return;
      projectFocus = index;
      const target = chapters[1].enter + projectStops[index];
      window.scrollTo({ top: offset + target * dimensions.current.height, behavior: "smooth" });
    };

    function restoreLocation() {
      cinematic?.cancel();
      focus = null;
      snapPresentation = true;
      const hasLocation = chapters.find(item => `#${item.id}` === location.hash);
      const saved = history.state?.portfolioReturn;
      if (Number.isFinite(saved)) window.scrollTo({ top: saved, behavior: "instant" });
      else if (hasLocation) changeLocation(hasLocation.id, false, false);
      queue();
    }

    function adapt() {
      resizeTarget = null;
      root.dataset.cinematic = String(media.matches);
      focus = null;
      previousFocus = -2;
      previousProject = -1;
      if (media.matches && cinematicSurface) {
        if (film.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) film.load();
        cinematic ??= createCinematic(root, cinematicSurface, pin, queue, cinematicPlan);
      }
      if (!media.matches) {
        cinematic?.destroy();
        cinematic = null;
        workspaceBlocked = false;
        setLocked(false);
        root.dataset.away = "false";
        setActiveStop("home");
        navigation.forEach(link => link.removeAttribute("aria-current"));
        layers.forEach(layer => {
          layer.inert = false;
          layer.style.cssText = "";
        });
        entries.forEach(entry => {
          (entry.lastElementChild as HTMLElement).inert = false;
        });
        resetHandoff(0);
        collapseCopy(0);
        identity.inert = false;
        identity.hidden = false;
        root.dataset.hero = "false";
        if (portrait.current) portrait.current.style.transform = "";
        previousIntro = -1;
        copyKey = "";
        for (const section of copy) {
          section.inert = false;
          for (const line of section.querySelectorAll<HTMLElement>("[data-step]")) line.inert = false;
        }
        if (driver.portrait) driver.portrait.mode = "start";
        resetHandoff(1);
        resetHandoff(2);
        driver.pose = null;
        driver.invalidate?.();
      }
      previousChapter = -2;
      measure(false);
      restoreLocation();
    }

    const observer = new ResizeObserver(() => measure());
    observer.observe(view);
    adapt();
    media.addEventListener("change", adapt);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("hashchange", restoreLocation);
    addEventListener("popstate", restoreLocation);

    return () => {
      cinematic?.destroy();
      cancelAnimationFrame(frame);
      observer.disconnect();
      flowObserver?.disconnect();
      media.removeEventListener("change", adapt);
      removeEventListener("scroll", onScroll);
      removeEventListener("hashchange", restoreLocation);
      removeEventListener("popstate", restoreLocation);
    };
  }, [chapters, driver]);

  const follow = useCallback((event: MouseEvent<HTMLAnchorElement>, id: Destination) => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate.current(id);
  }, []);

  function rememberCaseStudy(event: MouseEvent<HTMLElement>) {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!(event.target instanceof Element)) return;
    const strip = event.target.closest<HTMLButtonElement>("[data-project-jump]");
    if (strip) {
      jump.current(Number(strip.dataset.projectJump));
      return;
    }
    if (!event.target.closest(".pd-project-body a")) return;
    history.replaceState({ ...history.state, portfolioReturn: window.scrollY }, "");
  }

  return (
    <main
      onClickCapture={rememberCaseStudy}
      ref={track}
      id="main-content"
      tabIndex={-1}
      className="pd-journey"
      style={{ "--animated-height": `${refinedHeight}svh` } as React.CSSProperties}
      data-cinematic="false"
      data-hero="true"
      data-bag-focused={bagFocused ? "true" : "false"}
    >
      <button type="button" className="pl-skip" hidden aria-label="Skip transition (or press Escape)">
        Skip · Esc
      </button>

      <header ref={nav} className="pc-header" data-theme="light">
        <a href="/" onClick={e => follow(e, "hero")}>Ruizhe Lai</a>
        <nav aria-label="Workspace navigation">
          {[chapters[1], chapters[0], chapters[2]].map(item => (
            <a href={`#${item.id}`} key={item.id} onClick={e => follow(e, item.id)}>
              {item.label}
            </a>
          ))}
        </nav>
      </header>

      <nav className="pf-progress-rail" aria-label="Story progress">
        {RAIL_STOPS.map(stop => (
          <a
            key={stop.id}
            href={`#${stop.id}`}
            className="pf-rail-dot"
            data-active={activeStop === stop.id}
            aria-label={stop.label}
            aria-current={activeStop === stop.id ? "location" : undefined}
            onClick={e => follow(e, stop.id)}
          >
            <span className="pf-rail-label" aria-hidden="true">{stop.label}</span>
          </a>
        ))}
      </nav>

      <div ref={viewport} className="pd-viewport">
        <section className="portrait-hero" aria-labelledby="intro-heading">
          <div className="portrait-art" ref={portrait}>
            <img src="/images/standing.webp" alt="Ruizhe in a suit and black glasses" width="940" height="940" fetchPriority="high" />
            <video muted playsInline poster="/images/standing.webp" preload="auto" aria-hidden="true">
              <source media={CINEMATIC_QUERY} src="/images/desk.mp4" type="video/mp4" />
            </video>
          </div>
          <div className="portrait-copy">
            <p><Words>Hi, I'm</Words> <strong><Words>Ruizhe (Brad) Lai.</Words></strong></p>
            <h1 id="intro-heading"><Words>I design for people</Words><br /><Words>and build with technology.</Words></h1>
            <p><Words>I'm a Melbourne-based product designer with a multidisciplinary background in design and information technology. My work combines human-centred design, UX research, interaction design and AI-powered innovation.</Words></p>
            <p><Words>I enjoy exploring complex problems, understanding people's needs, and turning ideas into meaningful digital experiences — from initial research and concept development to interactive prototypes and functional products.</Words></p>
            <a href="#projects" onClick={e => follow(e, "projects")}>View my projects <span aria-hidden="true">↗</span></a>
          </div>
          <small>Scroll to explore my world<span aria-hidden="true">↓</span></small>
        </section>
        <div className="pc-workspace" id="home" tabIndex={-1}>
          <WorkspaceHero
            driver={driver}
            onNavigate={id => navigate.current(id, true)}
            onStatusChange={status => { workspaceStatus.current = status; }}
            onBackpackFocusChange={setBagFocused}
            locked={locked}
          />
        </div>
        {([["projects", projects], ["about", about], ["contact", contact]] as const).map(([id, body]) => (
          <section key={id} id={id} className="pd-layer" tabIndex={-1} aria-label={chapters.find(item => item.id === id)!.label}>
            {body}
          </section>
        ))}
      </div>
    </main>
  );
}
