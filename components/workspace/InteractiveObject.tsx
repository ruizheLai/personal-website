"use client";
import type { Interaction, InteractionPhase } from "@/lib/workspace-config";

export default function InteractiveObject({
  interaction,
  selected,
  phase,
  enabled,
  attach,
  onFocus,
  onBlur,
  onActivate,
  direct,
  hint,
  showHint,
}: {
  direct?: boolean;
  interaction: Interaction;
  selected: boolean;
  phase: InteractionPhase;
  enabled: boolean;
  attach: (element: HTMLDivElement | null) => void;
  onFocus: () => void;
  onBlur: () => void;
  onActivate: () => void;
  hint?: string;
  showHint?: boolean;
}) {
  const action = direct ? "Open" : selected && phase === "focused" ? "Enter" : "Focus";
  return (
    <div ref={attach} className="projected-object-control">
      <button
        type="button"
        className="scene-focus-target"
        disabled={!enabled || ((phase === "focused" || phase === "focusing" || phase === "transitioning") && !selected)}
        aria-disabled={phase === "focusing" || phase === "transitioning"}
        aria-describedby="workspace-instructions"
        aria-label={`${action} ${interaction.label}`}
        aria-pressed={direct ? undefined : selected}
        onFocus={onFocus}
        onBlur={onBlur}
        onClick={onActivate}
      />
      {hint && (
        <span className={`workspace-tooltip${showHint && enabled ? " is-visible" : ""}`} aria-hidden="true">
          {hint}
        </span>
      )}
    </div>
  );
}
