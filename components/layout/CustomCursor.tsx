"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import "./custom-cursor.css";

const interactive = [
  "a[href]", "button", "summary", "select", "label[for]", "input",
  "[role=button]", "[role=link]", "[role=tab]", "[role=slider]",
  "[role=checkbox]", "[role=switch]", "[data-cursor-action]",
].join(",");
const native = "textarea, input:not([type]), input:is([type=text],[type=email],[type=number],[type=password],[type=search],[type=tel],[type=url]), [role=textbox], iframe";

export default function CustomCursor() {
  const path = usePathname();
  const refresh = useRef<(() => void) | null>(null);

  useEffect(() => {
    const fine = matchMedia("(pointer: fine) and (hover: hover) and (forced-colors: none)");
    const root = document.documentElement;
    const dot = document.createElement("div");
    dot.className = "custom-cursor";
    dot.setAttribute("aria-hidden", "true");
    const events = new AbortController();
    const options = { signal: events.signal, capture: true, passive: true };
    let x = 0, y = 0, frame = 0;
    let inside = false, down = false;
    // Composite each region's CSS backgrounds, never the glyphs or antialiasing.
    function regionTone(hit: Element) {
      if (hit instanceof HTMLCanvasElement && hit.closest("[data-dark-object]")) return "white";
      let lightness = 0, remaining = 1;
      for (let el: Element | null = hit; el && remaining > .01; el = el.parentElement) {
        const color = getComputedStyle(el).backgroundColor;
        if (color === "rgba(0, 0, 0, 0)") continue;
        const channels = color.match(/[\d.]+/g);
        if (!channels || channels.length < 3) continue;
        const [r, g, b, alpha = 1] = channels.map(Number);
        lightness += remaining * alpha * (.213 * r + .715 * g + .072 * b);
        remaining *= 1 - alpha;
      }
      return lightness + 255 * remaining < 118 ? "white" : "black";
    }

    function hide() {
      root.removeAttribute("data-custom-cursor");
      if (!dot.hidden) dot.hidden = true;
    }

    function reset() {
      inside = down = false;
      cancelAnimationFrame(frame);
      frame = 0;
      hide();
    }

    function draw() {
      frame = 0;
      if (!inside || !fine.matches) return reset();
      try {
        const hit = document.elementFromPoint(x, y);
        if (!hit || hit.closest(native) || (hit instanceof HTMLElement && hit.isContentEditable)) {
          hide();
          return;
        }

        // Native modal dialogs paint above every document z-index.
        const host = hit.closest("dialog[open]") ?? document.body;
        if (dot.parentNode !== host) host.appendChild(dot);
        const scene = hit instanceof HTMLCanvasElement ? hit.closest<HTMLElement>("[data-object-cursor]")?.dataset.objectCursor : null;
        const action = hit.closest(interactive);
        const tone = regionTone(hit);
        if (dot.dataset.tone !== tone) dot.dataset.tone = tone;
        const hover = scene === "hover" || hit.matches(".fx-zoom-dialog") ||
          (action && !action.closest(":disabled, [aria-disabled=true], [inert]"));
        const state = scene === "drag" && down ? "drag" : down ? "press" : hover ? "hover" : "idle";
        if (dot.dataset.state !== state) dot.dataset.state = state;
        dot.style.translate = `${x - 4}px ${y - 4}px`;
        if (dot.hidden) dot.hidden = false;
        if (!root.hasAttribute("data-custom-cursor")) {
          if (getComputedStyle(dot).position !== "fixed" || !dot.getClientRects().length) return hide();
          root.setAttribute("data-custom-cursor", "");
        }
      } catch {
        reset();
      }
    }

    function schedule() {
      if (inside && !frame) frame = requestAnimationFrame(draw);
    }

    function pointer(event: PointerEvent) {
      if (event.pointerType !== "mouse" || !fine.matches) return reset();
      inside = true;
      down = event.type === "pointerdown" || (down && event.buttons !== 0);
      x = event.clientX;
      y = event.clientY;
      schedule();
    }

    // React commits raycast and grab changes independently of pointer events.
    const observer = new MutationObserver(changes => {
      if (changes.some(change => change.target !== dot)) schedule();
    });
    observer.observe(document.body, {
      subtree: true,
      attributeFilter: ["data-object-cursor", "data-dark-object", "data-theme", "inert", "open", "disabled", "hidden", "aria-disabled"],
    });
    refresh.current = schedule;
    for (const type of ["pointerover", "pointermove", "pointerdown", "pointerup"] as const) {
      window.addEventListener(type, pointer, options);
    }
    window.addEventListener("pointerout", event => {
      if (!event.relatedTarget) reset();
    }, options);
    window.addEventListener("pointercancel", reset, options);
    let mouseDrag = false;
    window.addEventListener("dragstart", () => {
      mouseDrag = inside;
      reset();
    }, options);
    window.addEventListener("dragend", event => {
      if (!mouseDrag) return;
      mouseDrag = false;
      if (!fine.matches || !document.elementFromPoint(event.clientX, event.clientY)) return;
      x = event.clientX;
      y = event.clientY;
      inside = true;
      down = false;
      schedule();
    }, options);
    window.addEventListener("blur", reset, { signal: events.signal });
    window.addEventListener("pagehide", reset, options);
    window.addEventListener("scroll", schedule, options);
    window.addEventListener("resize", schedule, options);
    document.addEventListener("transitionend", event => {
      if (event.propertyName === "background-color") schedule();
    }, options);
    document.addEventListener("visibilitychange", reset, options);
    fine.addEventListener("change", reset, options);
    return () => {
      events.abort();
      observer.disconnect();
      refresh.current = null;
      reset();
      dot.remove();
    };
  }, []);

  useEffect(() => { refresh.current?.(); }, [path]);
  return null;
}
