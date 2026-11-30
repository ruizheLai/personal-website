export const SECONDARY_OBJECTS = { backpack: "Backpack_Root", mug: "CoffeeMug", bin: "TrashBin" } as const;
export type SecondaryId = keyof typeof SECONDARY_OBJECTS;

export const BAG_CONTENT = [
  { label: "Football", file: "football", group: "Interests" },
  { label: "Basketball", file: "basketball", group: "Interests" },
  { label: "Running", file: "running", group: "Interests" },
  { label: "UI/UX Design", file: "uiux_design", group: "Skills" },
  { label: "Product Design", file: "product_design", group: "Skills" },
  { label: "AI Development", file: "ai_development", group: "Skills" },
] as const;

export const BAG_GROUPS = {
  skills: ["UI/UX Design", "Product Design", "AI Development"] as const,
  interests: ["Football", "Basketball", "Running", "Cycling"] as const,
};

export const INTERACTION_HINTS = {
  about: { label: "About me", action: "Open" },
  projects: { label: "Selected work", action: "Open" },
  contact: { label: "Get in touch", action: "Open" },
  backpack: { label: "Skills & interests", action: "Inspect" },
  mug: { label: "Coffee break", action: "Click" },
  bin: { label: "Drag to tilt", mobileLabel: "Tap to nudge" },
} as const;

export const SECONDARY_CONFIG = { exitDelay: 240, steamFps: 24, mobileSteamFps: 16, pocketAngle: -0.14 } as const;
export const PHYSICS_IDS = ["bin", "paper-1", "paper-2", "paper-3", "paper-4"] as const;
export type PhysicsBodyId = (typeof PHYSICS_IDS)[number];
export const GRABBABLE_IDS = ["bin"] as const;
export type GrabbableId = (typeof GRABBABLE_IDS)[number];
