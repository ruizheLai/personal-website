import type { InteractionId } from "@/lib/workspace-config";
import type { CinematicNavigation } from "./controller";
import { glide, unit } from "./rhythm";
import { cinematicPlan, fps as sourceFps, refinedChapters, refinedLanding, scene } from "./timeline";

const [about, projects, contact] = refinedChapters;
const desk = about.end + 0.035;
const noCopy = cinematicPlan.copy(-1, 1);
const navFps = 30;
const returnStart = 35;
const exitLength = 57;
const holds = [6, 10, 15, 19, 23, 27, 34];

const mix = (from: number, to: number, fraction: number) => from + (to - from) * glide(fraction);

const entranceStage = cinematicPlan.stages.find(stage => stage.media)!;
const entranceMedia = cinematicPlan.beats[0];
const roomStages = {
  projects: cinematicPlan.stages.find(stage => stage.id === "monitor-in")!,
  contact: cinematicPlan.stages.find(stage => stage.id === "phone-in")!,
};

export function workspaceObjectNavigation(anchor: number, destination: InteractionId): CinematicNavigation {
  if (destination === "about") {
    const seconds = (entranceMedia.frames[1] - entranceMedia.frames[0]) / sourceFps;
    return {
      anchor,
      target: refinedLanding,
      duration: entranceStage.duration,
      source: entranceMedia.forward,
      view(_, presentedTime) {
        const fraction = unit((presentedTime ?? 0) / seconds);
        return {
          progress: entranceStage.start + (entranceStage.end - entranceStage.start) * fraction,
          about: cinematicPlan.camera(0, fraction),
          scene: cinematicPlan.look(entranceMedia, fraction),
          text: cinematicPlan.copy(0, fraction),
        };
      },
    };
  }
  const { start, end, duration } = roomStages[destination];
  return {
    anchor,
    target: end,
    duration,
    view(elapsed) {
      return {
        progress: start + (end - start) * unit(elapsed / duration),
        about: null,
        text: noCopy,
      };
    },
  };
}

function rewindAbout(anchor: number, prelude: number, retreat: (elapsed: number) => number): CinematicNavigation {
  return {
    anchor,
    target: refinedLanding,
    prelude,
    duration: prelude + (56 / navFps) * 1000,
    source: "/images/phase5n/rewind.mp4",
    view(elapsed, presentedTime) {
      if (presentedTime === undefined) {
        return { progress: retreat(elapsed), about: null, text: noCopy };
      }
      const frame = Math.round(presentedTime * navFps);
      const fraction = unit(frame / 19);
      const text = frame < 20
        ? cinematicPlan.copy(6, 1)
        : frame < 37
          ? cinematicPlan.copy(frame < 29 ? 5 : 4, 1)
          : cinematicPlan.copy(0, 1);
      return {
        progress: mix(about.end - 0.001, refinedLanding, frame / 55),
        about: frame < 20 ? cinematicPlan.camera(7, 1 - fraction) : cinematicPlan.camera(0, 1),
        scene: frame < 20 ? scene(5, (216 - 101 * fraction) / sourceFps) : "unframed",
        text: { ...text, alpha: frame < 20 ? glide((fraction - 0.5) / 0.5) : 1 },
      };
    },
  };
}

function navigationRewind(anchor: number, destination: string): CinematicNavigation | undefined {
  const fromContact = anchor >= contact.start + 0.05;
  if (!fromContact || (destination !== "about" && destination !== "projects")) return;

  const retreat = 520;
  const prelude = retreat + 130;
  const room = contact;
  const roomExit = anchor > room.leave ? room.end + 0.001 : room.start - 0.001;

  if (destination === "projects") {
    return {
      anchor,
      target: projects.enter,
      prelude,
      duration: prelude + 850,
      view(elapsed) {
        const progress = elapsed < retreat
          ? mix(anchor, roomExit, elapsed / retreat)
          : elapsed < prelude
            ? desk
            : mix(projects.start, projects.enter, (elapsed - prelude) / 850);
        return { progress, about: null, text: noCopy };
      },
    };
  }

  return rewindAbout(anchor, prelude, elapsed => (elapsed < retreat ? mix(anchor, roomExit, elapsed / retreat) : desk));
}

function leaveAbout(anchor: number, room: typeof projects | typeof contact): CinematicNavigation {
  const index = cinematicPlan.stages.filter(stage => stage.media).findLastIndex(stage => stage.end <= anchor + 0.001);
  const firstFrame = holds[Math.max(0, index)] ?? holds[holds.length - 1];
  const postlude = 990;
  return {
    anchor,
    target: room.enter,
    postlude,
    duration: ((exitLength - firstFrame) / navFps) * 1000 + postlude,
    source: "/images/phase5o/about-forward.mp4",
    mediaStart: firstFrame / navFps,
    view(_, presentedTime, after) {
      if (after !== undefined) {
        const progress = after < 130 ? desk : mix(room.start, room.enter, (after - 130) / (postlude - 130));
        return { progress, about: null, text: noCopy };
      }
      const frame = Math.round((presentedTime ?? firstFrame / navFps) * navFps);
      const returnFraction = unit((frame - returnStart) / (exitLength - returnStart - 1));
      const textIndex = holds.findIndex(hold => hold >= frame);
      const text = presentedTime === undefined
        ? cinematicPlan.copy(index, 1)
        : cinematicPlan.copy(textIndex < 0 ? 6 : textIndex, 1);
      return {
        progress: mix(Math.max(about.enter, anchor), about.end - 0.001, frame < returnStart ? 0 : returnFraction),
        about: frame < returnStart ? cinematicPlan.camera(0, 1) : cinematicPlan.camera(7, returnFraction),
        scene: frame < returnStart ? "unframed" : scene(5, (116 + 100 * returnFraction) / sourceFps),
        text: { ...text, alpha: 1 - glide(returnFraction / 0.4) },
      };
    },
  };
}

function enterRoom(anchor: number, room: typeof projects | typeof contact, fromMonitor: boolean): CinematicNavigation {
  const retreat = fromMonitor ? 570 : 0;
  const approach = fromMonitor ? 850 : 1120;
  const prelude = fromMonitor ? retreat + 130 : 0;
  const monitorExit = anchor > projects.leave ? projects.end + 0.001 : projects.start - 0.001;
  return {
    anchor,
    target: room.enter,
    duration: prelude + approach,
    view(elapsed) {
      const progress = elapsed < retreat
        ? mix(anchor, monitorExit, elapsed / retreat)
        : elapsed < prelude
          ? desk
          : mix(room.start, room.enter, (elapsed - prelude) / approach);
      return { progress, about: null, text: noCopy };
    },
  };
}

export function topNavigationPlan(anchor: number, destination: string): { plan: CinematicNavigation; direction: 1 | -1 } | undefined {
  const back = navigationRewind(anchor, destination);
  if (back) return { plan: back, direction: -1 };
  const fromAbout = anchor >= about.start && anchor < about.end;
  const fromProjects = anchor >= projects.start && anchor < projects.end;
  if (destination === "about") {
    if (fromProjects) {
      const entry = workspaceObjectNavigation(anchor, "about");
      const prelude = 650;
      return { direction: 1, plan: { ...entry, prelude, duration: prelude + entry.duration,
        view: (elapsed, time) => elapsed < prelude
          ? { progress: mix(anchor, projects.end, elapsed / prelude), about: null, text: noCopy }
          : entry.view(elapsed - prelude, time) } };
    }
    if (anchor < about.start) return { plan: workspaceObjectNavigation(anchor, "about"), direction: 1 };
    if (anchor >= about.end) return { plan: rewindAbout(anchor, 150, () => desk), direction: -1 };
    return;
  }
  const room = destination === "projects" ? projects : destination === "contact" ? contact : null;
  if (!room || (anchor >= room.start && anchor < room.end)) return;
  if (fromAbout) return { plan: leaveAbout(anchor, room), direction: 1 };
  return { plan: enterRoom(anchor, room, fromProjects), direction: 1 };
}
