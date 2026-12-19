import type { InteractionId, SurfaceRect } from "@/lib/workspace-config";

export type JourneyDriver = {
  heroBounds?: {x:number; y:number; width:number};
  pose: { id: InteractionId; approach: number; hero?: boolean } | null;
  invalidate?: () => void;
  textures?: string[];
  portal?: boolean;
  whiteWorkspace?: boolean;
  projectedPortrait?: boolean;
  portrait?: {
    canvas: HTMLCanvasElement | null;
    revision: number;
    mode: "start" | "film" | "completed";
    clip: number;
    desiredClip: number;
  };
  project: (id: InteractionId, rect: SurfaceRect) => void;
};

export const journeyTextures = [
  "/images/phase5i/1-0.webp",
  "/images/phase5e/monitor.webp",
  "/images/phase5o/phone.webp",
];
