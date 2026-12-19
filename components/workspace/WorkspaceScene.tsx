"use client";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { useGLTF, useTexture } from "@react-three/drei";
import { AgXToneMapping, SRGBColorSpace } from "three";
import { INTERACTION_HINTS } from "@/lib/secondary-config";
import { INTERACTIONS, MODEL_URL, WORKSPACE_CONFIG as config, type InteractionId, type InteractionPhase } from "@/lib/workspace-config";
import WorkspaceModel, { type OverlayElements, type SurfaceRects } from "./WorkspaceModel";
import { journeyTextures, type JourneyDriver } from "./journey";
import type { FocusId } from "./CameraController";
import InteractiveObject from "./InteractiveObject";
import SecondaryOverlay, { type SecondaryElements } from "./secondary/SecondaryOverlay";
import { useSecondaryInteractions, useWorkspaceVisibility } from "./secondary/useSecondaryInteractions";
import HeroFallback from "./HeroFallback";
import SceneBoundary from "./SceneBoundary";
import { useReducedMotion } from "./useReducedMotion";
import { usePageTransition } from "./PageTransitionProvider";

export type WorkspaceStatus = "loading" | "ready" | "error" | "unavailable";
type FocusState = { id: FocusId | null; phase: InteractionPhase; revision: number };

export default function WorkspaceScene({
  driver,
  onNavigate,
  onStatusChange,
  onBackpackFocusChange,
  locked = false,
}: {
  driver?: JourneyDriver;
  onNavigate?: (id: InteractionId) => void;
  onStatusChange?: (status: WorkspaceStatus) => void;
  onBackpackFocusChange?: (focused: boolean) => void;
  locked?: boolean;
}) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [status, setStatus] = useState<WorkspaceStatus>("loading");
  const [attempt, setAttempt] = useState(0);
  const [small, setSmall] = useState(false);
  const [interacted, setInteracted] = useState(false);
  useEffect(() => {
    onStatusChange?.(status);
  }, [onStatusChange, status]);

  const reducedMotion = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  const visible = useWorkspaceVisibility(stage);
  const secondaryElements = useRef<SecondaryElements>({ anchors: {}, labels: [], physics: {}, toast: null });
  const { enter, resetRevision } = usePageTransition();
  const previousReset = useRef(resetRevision);
  const overlays = useRef<OverlayElements>({});
  const rects = useRef<SurfaceRects>({});
  const [hovered, setHovered] = useState<InteractionId | null>(null);
  const [keyboard, setKeyboard] = useState<InteractionId | null>(null);
  const [focus, setFocus] = useState<FocusState>({ id: null, phase: "idle", revision: 0 });

  useEffect(() => {
    if (previousReset.current === resetRevision) return;
    previousReset.current = resetRevision;
    setHovered(null);
    setKeyboard(null);
    setFocus(v => ({ id: null, phase: "focusing", revision: v.revision + 1 }));
  }, [resetRevision]);

  const bagFocused = focus.id === "backpack";
  useEffect(() => {
    onBackpackFocusChange?.(bagFocused);
  }, [bagFocused, onBackpackFocusChange]);

  const markInteracted = useCallback(() => {
    setInteracted(true);
  }, []);

  const focusBackpack = useCallback(() => {
    if (status !== "ready" || focus.phase === "focusing" || focus.phase === "transitioning") return;
    setInteracted(true);
    setHovered(null);
    setKeyboard(null);
    if (focus.id !== "backpack") setFocus(v => ({ id: "backpack", phase: "focusing", revision: v.revision + 1 }));
  }, [status, focus]);

  const secondary = useSecondaryInteractions(
    status === "ready" && (!focus.id || bagFocused) && focus.phase !== "focusing" && focus.phase !== "transitioning" && visible && !locked,
    bagFocused,
    bagFocused && focus.phase === "focused",
    focusBackpack,
  );

  const active = bagFocused ? null : ((focus.id as InteractionId | null) ?? hovered ?? keyboard);
  const phase = focus.phase === "idle" && (hovered || keyboard) ? "hovered" : focus.phase;
  const onReady = useCallback(() => setStatus("ready"), []);
  const onError = useCallback(() => setStatus("error"), []);

  const handleHoverChange = useCallback((next: InteractionId | null) => {
    if (next) setInteracted(true);
    setHovered(next);
  }, []);

  const reset = useCallback(
    (force = false) => {
      if (secondary.dragging || secondary.clickSuppressed()) return;
      secondary.closeBag(focus.id === "backpack");
      setFocus(v => (v.phase === "transitioning" || (!force && v.phase === "focusing") || !v.id ? v : { id: null, phase: "focusing", revision: v.revision + 1 }));
      setHovered(null);
    },
    [secondary.dragging, secondary.clickSuppressed, secondary.closeBag, focus.id],
  );

  const activate = useCallback(
    (id: InteractionId) => {
      if (secondary.dragging || secondary.clickSuppressed() || status !== "ready" || focus.phase === "focusing" || focus.phase === "transitioning") return;
      if (locked) return;
      setInteracted(true);
      if (bagFocused) {
        reset(true);
        return;
      }
      if (onNavigate) {
        secondary.closeBag();
        onNavigate(id);
        return;
      }
      secondary.closeBag();
      if (focus.id === id && focus.phase === "focused") {
        const rect = rects.current[id];
        if (!rect) return;
        setFocus(v => ({ ...v, phase: "transitioning" }));
        enter(id, rect);
      } else {
        setFocus(v => ({ id, phase: "focusing", revision: v.revision + 1 }));
      }
    },
    [status, focus, bagFocused, enter, reset, locked, onNavigate, secondary.dragging, secondary.clickSuppressed, secondary.closeBag],
  );

  const settled = useCallback(() => setFocus(v => (v.phase === "focusing" ? { ...v, phase: v.id ? "focused" : "idle" } : v)), []);

  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") reset(true);
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [reset]);

  useEffect(() => {
    if (interacted) return;
    const onScroll = () => {
      if (window.scrollY > 12) setInteracted(true);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [interacted]);

  useEffect(() => {
    if (secondary.hovered || secondary.bagOpen || secondary.dragging) setInteracted(true);
  }, [secondary.hovered, secondary.bagOpen, secondary.dragging]);

  useEffect(() => {
    let available = false;
    try {
      const context = document.createElement("canvas").getContext("webgl2");
      available = Boolean(context);
      context?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      available = false;
    }
    setSupported(available);
    if (!available) setStatus("unavailable");
    const resize = () => setSmall(window.innerWidth < 768);
    resize();
    window.addEventListener("resize", resize, { passive: true });
    return () => window.removeEventListener("resize", resize);
  }, []);

  const retry = () => {
    useGLTF.clear(MODEL_URL);
    useTexture.clear(driver?.textures ?? (driver ? journeyTextures : INTERACTIONS.map(i => i.image)));
    setStatus("loading");
    setAttempt(v => v + 1);
  };

  const shadowSize = small ? 512 : 1024;
  const showWhisper = status === "ready" && !locked && !interacted && !bagFocused && !small;

  return (
    <div
      ref={stage}
      className="workspace-stage"
      role="region"
      aria-label="Interactive 3D workspace"
      aria-busy={status === "loading"}
      inert={locked}
      data-dark-object={secondary.enabled && (secondary.dragging || hovered === "projects" || hovered === "contact" || secondary.hovered === "bin" || secondary.hovered === "backpack") ? "" : undefined}
      data-object-cursor={secondary.enabled ? (secondary.dragging ? "drag" : hovered || secondary.hovered ? "hover" : undefined) : undefined}
      data-phase={phase}
      data-focused={focus.id ?? ""}
    >
      {supported && (
        <SceneBoundary key={attempt} onError={onError}>
          <Canvas
            className={"workspace-canvas " + (status === "ready" ? "is-ready" : "")}
            orthographic
            camera={{ position: [0, 3.45, 8.5], near: 0.1, far: 300 }}
            frameloop="demand"
            dpr={[1, small ? config.rendering.mobileMaxDpr : config.rendering.maxDpr]}
            shadows="percentage"
            gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
            onPointerMissed={() => reset()}
            onCreated={({ gl }) => {
              gl.toneMapping = AgXToneMapping;
              gl.toneMappingExposure = config.rendering.exposure;
              gl.outputColorSpace = SRGBColorSpace;
            }}
          >
            {driver?.whiteWorkspace && <color attach="background" args={["#ffffff"]} />}
            <ambientLight intensity={1.1} />
            <hemisphereLight args={["#ffffff", "#c4c4c1", 1.1]} />
            <directionalLight
              position={[-3.5, 9, 5]}
              intensity={3.2}
              castShadow
              shadow-mapSize-width={shadowSize}
              shadow-mapSize-height={shadowSize}
              shadow-camera-left={-4}
              shadow-camera-right={4}
              shadow-camera-top={4}
              shadow-camera-bottom={-4}
              shadow-camera-near={0.5}
              shadow-camera-far={20}
              shadow-bias={-0.0002}
              shadow-normalBias={0.012}
              shadow-radius={4}
            />
            <directionalLight position={[4, 3, -2]} intensity={0.8} />
            <Suspense fallback={null}>
              <WorkspaceModel
                reducedMotion={reducedMotion}
                onReady={onReady}
                sceneReady={status === "ready"}
                small={small}
                active={active}
                hovered={hovered}
                command={focus}
                onSettled={settled}
                onHoverChange={handleHoverChange}
                onActivate={activate}
                onReset={reset}
                overlays={overlays}
                rects={rects}
                secondary={secondary}
                secondaryElements={secondaryElements}
                visible={visible && !locked}
                driver={driver}
              />
            </Suspense>
          </Canvas>
        </SceneBoundary>
      )}
      {supported && status !== "error" && (
        <div className="workspace-overlays">
          {INTERACTIONS.map(i => (
            <InteractiveObject
              direct={Boolean(onNavigate)}
              key={i.id}
              interaction={i}
              selected={focus.id === i.id}
              phase={phase}
              enabled={status === "ready" && !bagFocused && !secondary.dragging}
              attach={el => {
                overlays.current[i.id] = el;
              }}
              onFocus={() => {
                markInteracted();
                setKeyboard(i.id);
              }}
              onBlur={() => setKeyboard(null)}
              onActivate={() => activate(i.id)}
              hint={INTERACTION_HINTS[i.id].label}
              showHint={!small && (hovered === i.id || keyboard === i.id)}
            />
          ))}
        </div>
      )}
      {supported && status !== "error" && (
        <SecondaryOverlay
          state={secondary}
          elements={secondaryElements}
          enabled={secondary.enabled}
          small={small}
          onCloseBag={() => reset(true)}
        />
      )}
      {focus.id && !bagFocused && (
        <div className="workspace-focus-nav">
          <span role="status">
            {focus.phase === "focused" ? "Click again to enter" : focus.phase === "transitioning" ? "Opening page" : ""}
          </span>
        </div>
      )}
      <div className={`workspace-whisper${showWhisper ? " is-visible" : ""}`} aria-hidden="true">
        Hover objects to explore · Scroll for guided story
      </div>
      <span className="sr-only" id="workspace-instructions">
        {onNavigate
          ? "Select the monitor, picture frame or phone to open its destination."
          : "Select a main object once to focus, and again to enter. Click empty space or press Escape to return."}
      </span>
      {status !== "ready" && <HeroFallback status={status} retry={status === "error" ? retry : undefined} />}
    </div>
  );
}
