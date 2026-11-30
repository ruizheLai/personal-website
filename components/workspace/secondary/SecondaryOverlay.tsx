"use client";
import { useState, type RefObject } from "react";
import { BAG_CONTENT, BAG_GROUPS, GRABBABLE_IDS, INTERACTION_HINTS, type SecondaryId, type GrabbableId } from "@/lib/secondary-config";
import type { SecondaryState } from "./useSecondaryInteractions";

export type SecondaryElements = {
  anchors: Partial<Record<SecondaryId, HTMLDivElement | null>>;
  labels: (HTMLSpanElement | null)[];
  physics: Partial<Record<GrabbableId, HTMLDivElement | null>>;
  toast: HTMLDivElement | null;
};

export default function SecondaryOverlay({
  state,
  elements,
  enabled,
  small,
  onCloseBag,
}: {
  state: SecondaryState;
  elements: RefObject<SecondaryElements>;
  enabled: boolean;
  small: boolean;
  onCloseBag: () => void;
}) {
  const [focusedControl, setFocusedControl] = useState<SecondaryId | null>(null);
  const showDesktopLabels = !small && state.labelsVisible;
  const showMobileSheet = small && state.bagFocused;

  return (
    <div
      className="secondary-overlays"
      data-bag-open={state.bagOpen}
      data-bag-focused={state.bagFocused}
      data-labels-visible={state.labelsVisible}
      data-physics-moving={state.physicsMoving}
      data-held={state.held ?? ""}
      data-dragging={state.dragging}
    >
      {(["backpack", "mug"] as const).map(id => {
        const showHint = !small && !state.bagFocused && !state.dragging && enabled && (state.hovered === id || focusedControl === id);
        return (
          <div
            key={id}
            ref={el => {
              elements.current.anchors[id] = el;
            }}
            className="projected-object-control secondary-control"
          >
            <button
              type="button"
              className="scene-focus-target"
              aria-label={id === "backpack" ? "Inspect skills and interests" : "Coffee break"}
              aria-expanded={id === "backpack" ? state.bagFocused : undefined}
              aria-controls={id === "backpack" ? "backpack-content" : undefined}
              disabled={!enabled || state.dragging || (id === "mug" && state.bagFocused)}
              onClick={() => state.activate(id)}
              onFocus={() => {
                setFocusedControl(id);
                if (id === "mug") state.hover(id);
              }}
              onBlur={() => {
                setFocusedControl(null);
                state.hover(null);
              }}
            />
            <span className={`workspace-tooltip${showHint ? " is-visible" : ""}`} aria-hidden="true">
              {INTERACTION_HINTS[id].label}
            </span>
          </div>
        );
      })}

      {/* Desktop spatial labels with explicit Skills vs Interests visual distinction */}
      <div
        id="backpack-content"
        role="region"
        aria-label="Skills and interests"
        aria-hidden={!showDesktopLabels && !showMobileSheet}
        className="backpack-labels"
      >
        {!small &&
          BAG_CONTENT.map((item, i) => (
            <span
              key={item.file}
              ref={el => {
                elements.current.labels[i] = el;
              }}
              data-group={item.group}
              className={`backpack-label${showDesktopLabels ? " is-visible" : ""}`}
            >
              <i className="backpack-label-dot" aria-hidden="true" />
              {item.label}
            </span>
          ))}

        {showDesktopLabels && (
          <div className="backpack-legend-bar">
            <span className="backpack-legend-item" data-group="Skills">
              <i className="backpack-label-dot" aria-hidden="true" />
              Capabilities
            </span>
            <span className="backpack-legend-item" data-group="Interests">
              <i className="backpack-label-dot" aria-hidden="true" />
              Beyond work
            </span>
            <button type="button" className="backpack-close-btn" onClick={onCloseBag}>
              Close · Esc
            </button>
          </div>
        )}

        {/* Mobile non-overlapping grouped sheet */}
        {showMobileSheet && (
          <div className="backpack-mobile-sheet" role="dialog" aria-label="Skills and interests">
            <div className="backpack-sheet-header">
              <span>Inside the backpack</span>
              <button type="button" className="backpack-sheet-close" onClick={onCloseBag} aria-label="Close skills and interests">
                Close ×
              </button>
            </div>
            <div className="backpack-sheet-group">
              <h3>Capabilities</h3>
              <ul className="backpack-pill-list" data-group="Skills">
                {BAG_GROUPS.skills.map(label => (
                  <li key={label}>{label}</li>
                ))}
              </ul>
            </div>
            <div className="backpack-sheet-group">
              <h3>Beyond work</h3>
              <ul className="backpack-pill-list" data-group="Interests">
                {BAG_GROUPS.interests.map(label => (
                  <li key={label}>{label}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {GRABBABLE_IDS.map(id => {
        const showHint = !small && !state.bagFocused && !state.dragging && enabled && (state.hovered === "bin" || focusedControl === "bin");
        return (
          <div
            key={id}
            ref={el => {
              elements.current.physics[id] = el;
            }}
            className="projected-object-control physics-control"
          >
            <button
              type="button"
              className="scene-focus-target physical-focus-target"
              aria-label="Tilt trash bin"
              aria-describedby="grab-instructions"
              disabled={!enabled || state.bagFocused}
              onFocus={() => setFocusedControl("bin")}
              onBlur={() => setFocusedControl(null)}
              onKeyDown={event => state.physicsKeys.current?.(id, event.nativeEvent)}
            />
            <span className={`workspace-tooltip${showHint ? " is-visible" : ""}`} aria-hidden="true">
              {INTERACTION_HINTS.bin.label}
            </span>
          </div>
        );
      })}

      <span id="grab-instructions" className="sr-only">
        Drag to tilt the bin, then release. Keyboard: Space or Enter holds and releases; arrows tilt; Escape releases.
      </span>

      <div
        ref={el => {
          elements.current.toast = el;
        }}
        className={"coffee-message" + (state.mugMessage && enabled ? " is-visible" : "")}
        role="status"
      >
        {state.mugMessage && enabled ? "Coffee break?" : ""}
      </div>
    </div>
  );
}
