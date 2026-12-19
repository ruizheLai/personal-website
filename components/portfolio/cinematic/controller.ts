import { unit } from "./rhythm";
import {
  cinematicPlan,
  fps,
  initialPose,
  type CameraPoseState,
  type ChapterCopyState,
  type CinematicPlan,
  type Stage,
} from "./timeline";
import { createScrollLock } from "./scrollLock";

type State = "holding" | "preparing" | "playing-forward" | "playing-reverse" | "fast-forwarding" | "rewinding" | "settling" | "error";
export type NavigationIntent = "scroll" | "workspace-object" | "top-navigation";

export type CinematicNavigation = {
  anchor: number;
  target: number;
  prelude?: number;
  postlude?: number;
  duration: number;
  source?: string;
  mediaStart?: number;
  view: (elapsed: number, presentedTime?: number, elapsedAfterMedia?: number) => {
    progress: number;
    about: CameraPoseState | null;
    text: ChapterCopyState;
    scene?: "framed" | "unframed";
  };
};

type Run = {
  stage: Stage;
  direction: 1 | -1;
  anchor: number;
  started: number;
  clock: number;
  decoded: number;
  waiting: boolean;
  advanced: number;
  observed: number;
  target: number;
  poster: HTMLImageElement | null;
  abort: AbortController;
  blob?: string;
  settledAt?: number;
  navigation?: CinematicNavigation;
  launch?: () => void;
  awaitingPlayback?: boolean;
  mediaEnded?: number;
};

export function createCinematic(
  root: HTMLElement,
  surface: HTMLElement,
  pin: (position: number) => void,
  wake: () => void,
  plan: CinematicPlan = cinematicPlan,
) {
  const { stages, beats, clearance, hysteresis, aboutEnd } = plan;
  const mediaEnds = new Map(stages.map(stage => [stage.media, stage.end]));
  const settledIndex = (progress: number) => beats.findLastIndex(media => progress >= mediaEnds.get(media)! - 0.001);
  const image = surface.querySelector("img")!;
  const video = surface.querySelector("video")!;
  const film = root.querySelector<HTMLVideoElement>(".portrait-art video")!;
  let fallbackClock = false;
  function startPortrait(time: number) {
    fallbackClock = false;
    film.currentTime = time;
    void film.play().catch(() => { if (run?.direction === 1) fallbackClock = true; });
  }
  const stageElement = surface.parentElement!;
  const skip = root.querySelector<HTMLButtonElement>(".pl-skip");
  const listeners = new AbortController();
  const lock = createScrollLock(() => finish(), plan.responsive);
  let state: State = "holding";
  let run: Run | null = null;
  let previous: number | null = null;
  let timer = 0;
  let emergency = 0;
  let skipRevealTimer = 0;
  let callback = 0;
  let prepared: { url: string; abort: AbortController; data: Promise<Blob | null> } | null = null;
  let posterGeneration = 0;
  let pendingPose = "";

  function updateSkipVisibility(lockedNow: boolean) {
    clearTimeout(skipRevealTimer);
    if (!skip) return;
    if (!lockedNow) {
      skip.hidden = true;
      return;
    }
    // Keep snappy transitions clutter-free; gently reveal Skip if transition takes > 900ms.
    skipRevealTimer = window.setTimeout(() => {
      if (lock.locked) skip.hidden = false;
    }, 900);
  }

  function status(next: State) {
    state = next;
    root.dataset.cinematicState = state;
    updateSkipVisibility(lock.locked);
  }

  function prepare(stage: Stage | undefined, direction: 1 | -1) {
    if (stage && !stage.media && stage.start < stages.find(s => s.media)!.start) stage = stages.find(s => s.media);
    const url = direction > 0 ? stage?.media?.forward : stage?.media?.reverse;
    if (url && prepared?.url === url) return;
    prepared?.abort.abort();
    prepared = null;
    if (!url) return;
    const abort = new AbortController();
    const data = fetch(url, { cache: "force-cache", signal: abort.signal })
      .then(response => (response.ok ? response.blob() : null))
      .catch(() => null);
    prepared = { url, abort, data };
  }

  function stopVideo(current: Run | null) {
    clearTimeout(timer);
    clearTimeout(emergency);
    clearTimeout(skipRevealTimer);
    if (callback) video.cancelVideoFrameCallback(callback);
    callback = 0;
    film.pause();
    current?.abort.abort();
    if (video.hasAttribute("src")) {
      video.pause();
      video.removeAttribute("src");
      if (current?.navigation) video.preload = "none";
      video.load();
    }
    if (current?.blob) URL.revokeObjectURL(current.blob);
    surface.removeAttribute("data-playing");
  }

  function showPoster(index: number, decoded?: HTMLImageElement | null) {
    const beat = beats[index];
    const url = beat?.endPoster ?? initialPose;
    stageElement.dataset.scene = beat ? plan.look(beat, 1) : "framed";
    if (image.getAttribute("src") === url) {
      if (pendingPose) posterGeneration++;
      pendingPose = "";
      return;
    }
    if (decoded?.getAttribute("src") === url && decoded.complete && decoded.naturalWidth) {
      posterGeneration++;
      pendingPose = "";
      image.src = url;
      return;
    }
    if (pendingPose === url) return;
    const token = ++posterGeneration;
    pendingPose = url;
    const next = new Image();
    next.src = url;
    void next.decode().catch(() => {}).then(() => {
      if (token !== posterGeneration) return;
      pendingPose = "";
      if (next.naturalWidth) image.src = url;
    });
  }

  function finish(recovery = false) {
    const current = run;
    if (!current || current.settledAt !== undefined) return;
    clearTimeout(timer);
    if (callback) video.cancelVideoFrameCallback(callback);
    callback = 0;
    current.abort.abort();
    film.pause();
    video.pause();
    current.settledAt = performance.now();
    status(recovery ? "error" : "settling");
    wake();
  }

  function begin(stage: Stage, direction: 1 | -1, navigation?: CinematicNavigation, intent: NavigationIntent = "scroll") {
    const target = navigation?.target ?? (direction > 0 ? stage.end + clearance : Math.max(0, stage.start - clearance));
    const anchor = navigation?.anchor ?? (direction > 0 ? stage.start - clearance : stage.end + clearance);
    const url = navigation?.source ?? (direction > 0 ? stage.media?.forward : stage.media?.reverse);
    const poster = url ? new Image() : null;
    if (poster) poster.src = beats[settledIndex(target)]?.endPoster ?? initialPose;
    const current: Run = {
      stage,
      direction,
      anchor,
      target,
      poster,
      started: performance.now(),
      clock: 0,
      decoded: 0,
      waiting: false,
      advanced: 0,
      observed: 0,
      abort: new AbortController(),
      navigation,
    };
    run = current;
    posterGeneration++;
    pendingPose = "";
    lock.lock();
    pin(anchor);
    const playing = intent === "top-navigation"
      ? (direction > 0 ? "fast-forwarding" : "rewinding")
      : (direction > 0 ? "playing-forward" : "playing-reverse");
    status(navigation ? playing : "preparing");
    emergency = window.setTimeout(() => {
      if (run !== current) return;
      try {
        stopVideo(current);
        previous = target;
        pin(target);
      } finally {
        run = null;
        lock.unlock();
        status("holding");
        wake();
      }
    }, stage.duration + 6500);

    if (!url) {
      if (stage.id === "portrait-out" && direction === 1) startPortrait(0);
      current.clock = performance.now();
      status(playing);
      return;
    }

    const { signal } = current.abort;
    const original = () => {
      if (run !== current || signal.aborted) return;
      if (!navigation) video.src = current.blob ?? url;
      current.awaitingPlayback = false;
      void video.play().catch(() => {
        if (run === current && !signal.aborted) finish(true);
      });
    };

    function first() {
      if (run !== current || signal.aborted) return;
      current.clock = performance.now();
      current.advanced = current.clock;
      surface.setAttribute("data-playing", "");
      status(playing);
      clearTimeout(timer);
      timer = window.setTimeout(() => finish(true), stage.duration + 4000);
      wake();
    }

    if (typeof video.requestVideoFrameCallback === "function") {
      const frame: VideoFrameRequestCallback = (_, metadata) => {
        callback = 0;
        if (run !== current || signal.aborted) return;
        if (current.awaitingPlayback) {
          callback = video.requestVideoFrameCallback(frame);
          return;
        }
        current.decoded = metadata.mediaTime;
        if (!current.clock) first();
        if (metadata.mediaTime > current.observed) {
          current.advanced = performance.now();
          current.observed = metadata.mediaTime;
          current.waiting = false;
        }
        callback = video.requestVideoFrameCallback(frame);
      };
      callback = video.requestVideoFrameCallback(frame);
    } else {
      video.addEventListener("playing", first, { once: true, signal });
      video.addEventListener("timeupdate", () => {
        current.decoded = video.currentTime;
        current.advanced = performance.now();
        current.waiting = false;
      }, { signal });
    }

    video.addEventListener("waiting", () => {
      if (!current.clock) return;
      current.waiting = true;
    }, { signal });

    video.addEventListener("ended", () => {
      if (navigation?.postlude && current.clock) {
        current.mediaEnded = performance.now();
        wake();
      } else {
        finish();
      }
    }, { once: true, signal });

    video.addEventListener("error", () => finish(true), { once: true, signal });
    timer = window.setTimeout(() => finish(true), 4500);

    if (navigation) {
      current.awaitingPlayback = true;
      const start = navigation.mediaStart ?? 0;
      let ready = start === 0;
      let requested = false;
      current.launch = () => {
        requested = true;
        if (ready) original();
      };
      if (start > 0) {
        video.addEventListener("loadedmetadata", () => { video.currentTime = start; }, { once: true, signal });
        video.addEventListener("seeked", () => {
          ready = true;
          if (requested) original();
        }, { once: true, signal });
      }
      video.preload = "auto";
      video.src = url;
    } else if (prepared?.url === url) {
      void prepared.data.then(data => {
        if (run !== current || signal.aborted) return;
        if (data) current.blob = URL.createObjectURL(data);
        original();
      });
    } else {
      original();
    }
  }

  function visual(index: number, fraction: number, progress: number) {
    return {
      progress,
      about: progress < aboutEnd && index >= 0 ? plan.camera(index, fraction) : null,
      text: plan.copy(index, fraction),
    };
  }

  function hold(progress: number) {
    const index = settledIndex(progress);
    showPoster(index);
    return visual(index, 1, progress);
  }

  // Reverse the camera from its current position without changing its speed.
  window.addEventListener("wheel", event => {
    if (!run || run.stage.id !== "portrait-out" || run.settledAt !== undefined ||
        event.deltaY * run.direction >= -15 || event.ctrlKey) return;
    const now = performance.now();
    const elapsed = run.direction === 1 && !fallbackClock ? film.currentTime * 1000 : Math.min(run.stage.duration, now - run.clock);
    run.direction = run.direction === 1 ? -1 : 1;
    run.target = run.direction === 1 ? run.stage.end + clearance : 0;
    run.clock = now - (run.stage.duration - elapsed);
    if (run.direction === 1) startPortrait((run.stage.duration - elapsed) / 1000);
    else film.pause();
  }, { signal: listeners.signal, passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && run) finish();
  }, { signal: listeners.signal });
  skip?.addEventListener("click", () => finish(), { signal: listeners.signal });
  status("holding");

  return {
    sample(raw: number, now: number, snap: boolean) {
      if (!run && !snap && previous !== null) {
        const earlier = previous;
        const direction: 1 | -1 = raw > earlier ? 1 : -1;
        const stage = direction > 0
          ? stages.find(item => earlier <= item.start + hysteresis && raw > item.start + hysteresis)
          : stages.findLast(item => earlier >= item.end - hysteresis && raw < item.end - hysteresis);
        if (stage) {
          begin(stage, direction);
        } else if (Math.abs(raw - earlier) > 0.006) {
          prepare(direction > 0 ? stages.find(item => item.start >= raw) : stages.findLast(item => item.end <= raw), direction);
        }
      }

      const current = run;
      if (!current) {
        if (previous === null) prepare(stages.find(item => item.start >= raw), 1);
        previous = raw;
        return hold(raw);
      }

      if (current.settledAt !== undefined) {
        const { target, poster } = current;
        const index = settledIndex(target);
        showPoster(index, poster);
        pin(target);
        previous = target;
        if ((!poster || poster.complete || now - current.settledAt > 180) && now - current.settledAt > 34) {
          const moveFocus = skip && document.activeElement === skip;
          stopVideo(current);
          run = null;
          lock.unlock();
          status("holding");
          if (moveFocus) root.focus({ preventScroll: true });
          const nextStage = current.direction > 0
            ? stages.find(item => item.start >= target)
            : stages.findLast(item => item.end <= target);
          prepare(nextStage, current.direction);
        }
        return visual(index, 1, target);
      }

      if (Math.abs(raw - current.anchor) > 0.004) pin(current.anchor);

      if (current.navigation) {
        const navigation = current.navigation;
        const elapsed = now - current.started;
        if (current.launch && elapsed >= (navigation.prelude ?? 0)) {
          const launch = current.launch;
          current.launch = undefined;
          launch();
        }
        const after = current.mediaEnded === undefined ? undefined : Math.max(0, now - current.mediaEnded);
        if (navigation.source) {
          if (after !== undefined) {
            if (after >= (navigation.postlude ?? 0)) finish();
          } else if (current.clock && now - current.advanced > 2400) {
            finish(true);
          }
        } else if (elapsed >= navigation.duration) {
          finish();
        }
        const time = typeof video.requestVideoFrameCallback === "function" || current.waiting ? current.decoded : video.currentTime;
        const view = navigation.view(elapsed, navigation.source && current.clock ? time : undefined, after);
        if (view.scene) stageElement.dataset.scene = view.scene;
        return view;
      }

      if (state === "preparing") return hold(current.anchor);

      const { stage, direction } = current;
      const media = stage.media;
      let fraction: number;
      if (media) {
        if (now - current.advanced > 2400) finish(true);
        const displayed = current.waiting ? current.decoded : Math.min(video.currentTime, current.decoded + 1 / fps);
        const duration = Math.max(
          0.04,
          plan.responsive && Number.isFinite(video.duration)
            ? video.duration - 1 / fps
            : (media.frames[1] - media.frames[0]) / fps,
        );
        fraction = unit(displayed / duration);
      } else {
        fraction = unit((now - current.clock) / stage.duration);
        if (stage.id === "portrait-out") {
          if (direction === 1 && !fallbackClock && !film.error) {
            fraction = film.ended ? 1 : unit(film.currentTime / 5);
          } else if (!film.seeking && film.readyState >= 2) {
            // Reverse by frame using the same short-GOP file.
            film.currentTime = Math.round((direction === 1 ? fraction : 1 - fraction) * 120) / 24;
          }
        }
        if (fraction >= 1) finish();
      }

      const authored = direction > 0 ? fraction : 1 - fraction;
      const progress = stage.start + (stage.end - stage.start) * authored;
      if (!media) return { progress, about: null, text: plan.copy(-1, 1) };
      const index = beats.indexOf(media);
      stageElement.dataset.scene = plan.look(media, authored);
      return visual(index, authored, progress);
    },
    get active() {
      return lock.locked;
    },
    get navigating() {
      return Boolean(run?.navigation);
    },
    navigate(navigation: CinematicNavigation, direction: 1 | -1, intent: NavigationIntent = "top-navigation") {
      const { anchor, target, duration } = navigation;
      const id = intent === "workspace-object" ? "workspace-object" : direction > 0 ? "navigation-forward" : "navigation-rewind";
      begin({ id, start: Math.min(anchor, target), end: Math.max(anchor, target), duration }, direction, navigation, intent);
    },
    cancel() {
      stopVideo(run);
      run = null;
      previous = null;
      posterGeneration++;
      pendingPose = "";
      prepared?.abort.abort();
      prepared = null;
      lock.unlock(false);
      status("holding");
    },
    destroy() {
      this.cancel();
      listeners.abort();
      lock.destroy();
    },
  };
}
