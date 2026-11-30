import { glide, unit } from "./rhythm";

export const fps = 24;
export const tucked = 0.001;

const PHASE5I_ROOT = "/images/phase5i";
const PHASE5L_ROOT = "/images/phase5l";
const PHASE5M_ROOT = "/images/phase5m";

export type MediaBeat = {
  id: string;
  clip: number;
  frames: readonly [number, number];
  camera: "approach" | "pull" | "stage" | "return";
  copy: "" | "intro" | "education" | "capabilities" | "interests";
  step: number;
  startPoster: string;
  endPoster: string;
  forward: string;
  reverse: string;
};

export type Stage = {
  id: string;
  start: number;
  end: number;
  duration: number;
  media?: MediaBeat;
};

export type ChapterCopyState = {
  chapter: string;
  step: number;
  alpha: number;
  line: number;
};

export type CameraPoseState = {
  approach: number;
  reveal: number;
};

export type CinematicPlan = {
  stages: Stage[];
  beats: MediaBeat[];
  aboutEnd: number;
  clearance: number;
  hysteresis: number;
  responsive?: boolean;
  camera: (index: number, fraction: number) => CameraPoseState;
  copy: (index: number, fraction: number) => ChapterCopyState;
  look: (beat: MediaBeat, fraction: number) => "framed" | "unframed";
};

export const initialPose = `${PHASE5I_ROOT}/1-0.webp`;
export const finalPose = `${PHASE5I_ROOT}/5-216.webp`;

export const refinedBeats: MediaBeat[] = [
  {
    id: "entrance",
    clip: 1,
    frames: [0, 241],
    camera: "approach",
    copy: "intro",
    step: 0,
    startPoster: initialPose,
    endPoster: `${PHASE5I_ROOT}/2-120.webp`,
    forward: `${PHASE5M_ROOT}/entrance-forward.mp4`,
    reverse: `${PHASE5M_ROOT}/entrance-reverse.mp4`,
  },
  {
    id: "design",
    clip: 3,
    frames: [0, 73],
    camera: "stage",
    copy: "education",
    step: 0,
    startPoster: `${PHASE5M_ROOT}/3-0.webp`,
    endPoster: `${PHASE5M_ROOT}/3-73.webp`,
    forward: `${PHASE5M_ROOT}/design-forward.mp4`,
    reverse: `${PHASE5M_ROOT}/design-reverse.mp4`,
  },
  {
    id: "technology",
    clip: 3,
    frames: [74, 120],
    camera: "stage",
    copy: "education",
    step: 1,
    startPoster: `${PHASE5M_ROOT}/3-74.webp`,
    endPoster: `${PHASE5M_ROOT}/3-120.webp`,
    forward: `${PHASE5M_ROOT}/technology-forward.mp4`,
    reverse: `${PHASE5M_ROOT}/technology-reverse.mp4`,
  },
  {
    id: "problem",
    clip: 4,
    frames: [0, 60],
    camera: "stage",
    copy: "capabilities",
    step: 0,
    startPoster: `${PHASE5M_ROOT}/4-0.webp`,
    endPoster: `${PHASE5M_ROOT}/4-60.webp`,
    forward: `${PHASE5M_ROOT}/problem-forward.mp4`,
    reverse: `${PHASE5M_ROOT}/problem-reverse.mp4`,
  },
  {
    id: "research",
    clip: 4,
    frames: [61, 120],
    camera: "stage",
    copy: "capabilities",
    step: 1,
    startPoster: `${PHASE5M_ROOT}/4-61.webp`,
    endPoster: `${PHASE5M_ROOT}/4-120.webp`,
    forward: `${PHASE5M_ROOT}/research-forward.mp4`,
    reverse: `${PHASE5M_ROOT}/research-reverse.mp4`,
  },
  {
    id: "interface",
    clip: 4,
    frames: [121, 175],
    camera: "stage",
    copy: "capabilities",
    step: 2,
    startPoster: `${PHASE5M_ROOT}/4-121.webp`,
    endPoster: `${PHASE5M_ROOT}/4-175.webp`,
    forward: `${PHASE5M_ROOT}/interface-forward.mp4`,
    reverse: `${PHASE5M_ROOT}/interface-reverse.mp4`,
  },
  {
    id: "build",
    clip: 4,
    frames: [176, 216],
    camera: "stage",
    copy: "capabilities",
    step: 3,
    startPoster: `${PHASE5M_ROOT}/4-176.webp`,
    endPoster: `${PHASE5M_ROOT}/4-216.webp`,
    forward: `${PHASE5M_ROOT}/build-forward.mp4`,
    reverse: `${PHASE5M_ROOT}/build-reverse.mp4`,
  },
  {
    id: "sports",
    clip: 5,
    frames: [0, 115],
    camera: "stage",
    copy: "interests",
    step: 0,
    startPoster: `${PHASE5I_ROOT}/5-0.webp`,
    endPoster: `${PHASE5I_ROOT}/5-115.webp`,
    forward: `${PHASE5L_ROOT}/sports-forward.mp4`,
    reverse: `${PHASE5L_ROOT}/sports-reverse.mp4`,
  },
  {
    id: "return",
    clip: 5,
    frames: [115, 216],
    camera: "return",
    copy: "",
    step: 0,
    startPoster: `${PHASE5I_ROOT}/5-115.webp`,
    endPoster: finalPose,
    forward: `${PHASE5I_ROOT}/return-forward.mp4`,
    reverse: `${PHASE5I_ROOT}/return-reverse.mp4`,
  },
];

const gap = 0.076;
const start = 0.085;
const widths = [0.7, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.38, 0.46];
const precision = (value: number) => Number(value.toFixed(3));

let cursor = start;
const videoStages: Stage[] = refinedBeats.map((media, index) => {
  const end = precision(cursor + widths[index]);
  const stage: Stage = {
    id: media.id,
    start: cursor,
    end,
    duration: ((media.frames[1] - media.frames[0] + 1) / fps) * 1000,
    media,
  };
  cursor = precision(end + gap);
  return stage;
});

const exitStage = videoStages[videoStages.length - 1];
const monitorChapter = {
  id: "projects" as const,
  label: "Projects",
  start: cursor,
  enter: precision(cursor + 0.82),
  leave: precision(cursor + 2.68),
  end: precision(cursor + 3.44),
};
const phoneStart = precision(monitorChapter.end + gap);
const phoneChapter = {
  id: "contact" as const,
  label: "Contact",
  start: phoneStart,
  enter: precision(phoneStart + 0.8),
  leave: precision(phoneStart + 1.24),
  end: precision(phoneStart + 1.8),
};

export const refinedChapters = [
  { id: "about" as const, label: "About", start, enter: videoStages[0].end, leave: exitStage.start, end: exitStage.end },
  monitorChapter,
  phoneChapter,
] as const;

export const refinedHeight = (phoneChapter.enter + 1) * 100;
export const refinedLanding = videoStages[0].end + gap / 2;

export function scene(clip: number, time: number): "framed" | "unframed" {
  return (clip === 1 && time < 3) || (clip === 5 && time >= 6.25) ? "framed" : "unframed";
}

function baseCamera(cameraKind: MediaBeat["camera"] | undefined, fraction: number): CameraPoseState {
  switch (cameraKind) {
    case "approach": {
      const pull = (fraction - 0.55) / 0.45;
      return fraction <= 0.55
        ? { approach: 0.84 * glide(fraction / 0.55), reveal: tucked }
        : { approach: 0.84 + 0.16 * glide(pull), reveal: tucked + (1 - tucked) * glide((pull - 0.08) / 0.47) };
    }
    case "return":
      return {
        approach: 1 - glide((fraction - 0.42) / 0.58),
        reveal: 1 - (1 - tucked) * glide((fraction - 0.36) / 0.58),
      };
    case "stage":
      return { approach: 1, reveal: 1 };
    default:
      return { approach: 0, reveal: 0 };
  }
}

function refinedCopy(index: number, fraction: number): ChapterCopyState {
  if (index === 0) {
    const alpha = glide((fraction * 241 - 218) / 23);
    return { chapter: alpha > 0 ? "intro" : "", step: 0, alpha, line: 1 };
  }
  const previous = refinedBeats[index - 1];
  const next = refinedBeats[index];
  if (!next || fraction === 1) return { chapter: next?.copy ?? "", step: next?.step ?? 0, alpha: 1, line: 1 };
  if (previous?.copy && previous.copy === next.copy) {
    const line = unit((fraction - 0.86) / 0.14);
    return { chapter: next.copy, step: line > 0 ? next.step : previous.step, alpha: 1, line: line || 1 };
  }
  if (fraction < 0.24) return { chapter: previous?.copy ?? "", step: previous?.step ?? 0, alpha: 1 - glide(fraction / 0.24), line: 1 };
  return { chapter: fraction > 0.86 ? next.copy : "", step: next.step, alpha: glide((fraction - 0.86) / 0.14), line: 1 };
}

const copyCues: readonly [number, number][] = [
  [35, 48], [107, 115], [26, 42], [81, 98], [137, 155], [191, 205], [59, 86],
];
const chapterHandoffOpacity = 0.2;

export const cinematicPlan: CinematicPlan = {
  stages: [
    ...videoStages,
    { id: "monitor-in", start: monitorChapter.start, end: monitorChapter.enter, duration: 1000 },
    { id: "monitor-out", start: monitorChapter.leave, end: monitorChapter.end, duration: 850 },
    { id: "phone-in", start: phoneChapter.start, end: phoneChapter.enter, duration: 950 },
  ],
  beats: refinedBeats,
  aboutEnd: exitStage.end,
  clearance: 0.013,
  hysteresis: 0.005,
  responsive: true,
  camera(index, fraction) {
    if (index === 0) return baseCamera("approach", unit((fraction * 241) / 120));
    return baseCamera(refinedBeats[index]?.camera, fraction);
  },
  look(beat, fraction) {
    if (beat.id === "entrance") {
      const frame = fraction * 241;
      return frame >= 121 ? "unframed" : scene(1, frame / fps);
    }
    return scene(beat.clip, (beat.frames[0] + (beat.frames[1] - beat.frames[0]) * fraction) / fps);
  },
  copy(index, fraction) {
    const cue = copyCues[index - 1];
    if (!cue) return refinedCopy(index, fraction);
    const [first, last] = refinedBeats[index].frames;
    const frame = first + fraction * (last - first);
    const [cueStart, cueEnd] = cue;
    const previous = refinedCopy(index - 1, 1);
    const next = refinedCopy(index, 1);
    const alpha = glide((frame - cueStart) / (cueEnd - cueStart));
    if (next.chapter === previous.chapter) {
      return frame <= cueStart ? previous : { ...next, line: alpha };
    }
    const handoffOpacity = (amount: number) => chapterHandoffOpacity + (1 - chapterHandoffOpacity) * amount;
    if (frame <= cueStart) {
      return { ...previous, alpha: handoffOpacity(unit((cueStart - frame) / 7)) };
    }
    return { ...next, alpha: handoffOpacity(alpha) };
  },
};
