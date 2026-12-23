import React, { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

const VIDEO_PATH = "/assets/video/splash.mp4";
const POSTER_PATH = "/Frames/frame_001.webp";
const AUDIO_PATH = "/audio/spark.mp3";

const TOTAL_FRAMES = 100;
const FALLBACK_DURATION_MS = 9960;
const EXIT_DURATION_MS = 850;
const AUDIO_FADE_OUT_MS = 550;

// Exact inverse of t(n) = a*n + b*n^2 used to mux splash.mp4 so the canvas fallback
// hits the exact same climax peak at 7.5s-7.6s (frame 66) as spark.mp3.
const MAP_A = 0.1484848485;
const MAP_B = -0.0005050505;
const MAX_MAPPED_TIME = MAP_A * (TOTAL_FRAMES - 1) + MAP_B * (TOTAL_FRAMES - 1) * (TOTAL_FRAMES - 1);

function timeToFrameIndex(seconds: number): number {
  const clamped = Math.max(0, Math.min(MAX_MAPPED_TIME, seconds));
  // Solve b*n^2 + a*n - clamped = 0 for the valid monotonic root in [0, 99]
  const disc = Math.max(0, MAP_A * MAP_A + 4 * MAP_B * clamped);
  const n = (-MAP_A + Math.sqrt(disc)) / (2 * MAP_B);
  return Math.max(0, Math.min(TOTAL_FRAMES - 1, n));
}

export default function SplashScreen() {
  const [isVisible, setIsVisible] = useState<boolean>(true);
  const [isReady, setIsReady] = useState(false);
  const [isHiding, setIsHiding] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);
  const [useCanvasFallback, setUseCanvasFallback] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const isFinishedRef = useRef(false);
  const isMutedRef = useRef(false);
  const needsUnlockRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);
  const fadeRafRef = useRef<number | null>(null);
  const exitTimeoutRef = useRef<number | null>(null);
  const useCanvasFallbackRef = useRef(false);

  useEffect(() => {
    useCanvasFallbackRef.current = useCanvasFallback;
  }, [useCanvasFallback]);

  const cancelFade = useCallback(() => {
    if (fadeRafRef.current !== null) {
      cancelAnimationFrame(fadeRafRef.current);
      fadeRafRef.current = null;
    }
  }, []);

  const getActiveMedia = useCallback((): HTMLMediaElement | null => {
    return useCanvasFallbackRef.current ? audioRef.current : videoRef.current;
  }, []);

  const fadeOutAndStop = useCallback(
    (media: HTMLMediaElement | null) => {
      if (!media || media.paused || media.muted) return;
      cancelFade();

      const startVolume = media.volume;
      const startTime = performance.now();

      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / Math.max(1, AUDIO_FADE_OUT_MS));
        const eased = 1 - Math.pow(1 - t, 3);
        const nextVol = Math.max(0, Math.min(1, startVolume * (1 - eased)));
        try {
          media.volume = nextVol;
        } catch {
          // Ignore mobile browsers where volume is read-only.
        }

        if (t < 1) {
          fadeRafRef.current = requestAnimationFrame(step);
        } else {
          fadeRafRef.current = null;
          media.pause();
        }
      };

      fadeRafRef.current = requestAnimationFrame(step);
    },
    [cancelFade],
  );

  const unlockSoundNow = useCallback(async (): Promise<boolean> => {
    if (isFinishedRef.current || isMutedRef.current) return false;
    const media = getActiveMedia();
    if (!media) return false;

    try {
      media.muted = false;
      media.volume = 1;
      await media.play();
      needsUnlockRef.current = false;
      setNeedsAudioUnlock(false);
      return true;
    } catch {
      return false;
    }
  }, [getActiveMedia]);

  const toggleMute = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();

      const media = getActiveMedia();

      // If browser blocked autoplay and user tapped the sound prompt, unmute immediately.
      if (needsUnlockRef.current && !isMutedRef.current) {
        void unlockSoundNow();
        return;
      }

      setIsMuted((previous) => {
        const next = !previous;
        isMutedRef.current = next;

        if (media) {
          cancelFade();
          if (next) {
            media.muted = true;
            needsUnlockRef.current = false;
            setNeedsAudioUnlock(false);
          } else {
            media.muted = false;
            try {
              media.volume = 1;
            } catch {
              // Ignore read-only volume.
            }
            if (!isFinishedRef.current) {
              void media
                .play()
                .then(() => {
                  needsUnlockRef.current = false;
                  setNeedsAudioUnlock(false);
                })
                .catch(() => {
                  // Will retry on next gesture.
                });
            }
          }
        }

        return next;
      });
    },
    [cancelFade, getActiveMedia, unlockSoundNow],
  );

  const finishSplash = useCallback(() => {
    if (isFinishedRef.current) return;
    isFinishedRef.current = true;

    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }

    if (progressBarRef.current) {
      progressBarRef.current.style.transform = "scaleX(1)";
    }

    fadeOutAndStop(getActiveMedia());
    setNeedsAudioUnlock(false);
    setIsHiding(true);

    exitTimeoutRef.current = window.setTimeout(() => {
      setIsVisible(false);
    }, EXIT_DURATION_MS);
  }, [fadeOutAndStop, getActiveMedia]);

  // Prevent background scrolling while splash is active without layout shift
  useEffect(() => {
    if (!isVisible || isHiding) return;

    const preventScroll = (event: Event) => {
      event.preventDefault();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" ||
        event.key === "Enter" ||
        event.key === " "
      ) {
        event.preventDefault();
        finishSplash();
        return;
      }

      if (
        event.key === "ArrowDown" ||
        event.key === "ArrowUp" ||
        event.key === "PageDown" ||
        event.key === "PageUp" ||
        event.key === "Home" ||
        event.key === "End"
      ) {
        event.preventDefault();
      }
    };

    window.addEventListener("wheel", preventScroll, { passive: false });
    window.addEventListener("touchmove", preventScroll, { passive: false });
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("wheel", preventScroll);
      window.removeEventListener("touchmove", preventScroll);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isVisible, isHiding, finishSplash]);

  useEffect(() => {
    if (!isVisible) return;

    const hintTimer = window.setTimeout(() => {
      if (!isFinishedRef.current) {
        setShowHint(true);
      }
    }, 900);

    return () => window.clearTimeout(hintTimer);
  }, [isVisible]);

  // Persistent gesture-unlock loop so the very first interaction forces audio on
  useEffect(() => {
    if (!isVisible || isHiding) return;

    const tryUnlock = () => {
      if (isFinishedRef.current || isMutedRef.current) return;
      const media = getActiveMedia();
      if (!media) return;
      if (!media.muted && !media.paused && !needsUnlockRef.current) return;

      void unlockSoundNow();
    };

    const events = [
      "pointerdown",
      "touchstart",
      "mousedown",
      "keydown",
      "click",
    ] as const;

    events.forEach((evt) => {
      window.addEventListener(evt, tryUnlock, { capture: true, passive: true });
    });

    return () => {
      events.forEach((evt) => {
        window.removeEventListener(evt, tryUnlock, { capture: true });
      });
    };
  }, [isVisible, isHiding, getActiveMedia, unlockSoundNow]);

  // Primary 60fps video playback with embedded frame-accurate synced audio
  useEffect(() => {
    if (!isVisible || useCanvasFallback) return;

    isFinishedRef.current = false;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (reducedMotion) {
      finishSplash();
      return;
    }

    const video = videoRef.current;
    if (!video) return;

    let smoothProgress = 0;
    let lastTimestamp = performance.now();
    let playbackAttempted = false;
    let effectActive = true;

    const attemptAutoplay = async () => {
      if (!effectActive || isFinishedRef.current) return;

      // 1) Force unmuted playback first so embedded audio starts locked to frame 0.
      if (!isMutedRef.current) {
        try {
          video.muted = false;
          video.volume = 1;
          await video.play();
          if (!effectActive) return;
          needsUnlockRef.current = false;
          setNeedsAudioUnlock(false);
          setIsReady(true);
          return;
        } catch (err: unknown) {
          if (!effectActive || isFinishedRef.current) return;
          if (err instanceof DOMException && err.name === "AbortError") return;
          // Autoplay with sound was blocked by the browser; start visuals immediately
          // and mark sound to unlock automatically on the first gesture.
          needsUnlockRef.current = true;
          setNeedsAudioUnlock(true);
        }
      }

      // 2) Fall back to muted video playback so animation starts right away with zero delay.
      try {
        video.muted = true;
        await video.play();
        if (!effectActive) return;
        setIsReady(true);
      } catch (err: unknown) {
        if (!effectActive || isFinishedRef.current) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        setUseCanvasFallback(true);
      }
    };

    const handleReady = () => {
      if (!effectActive) return;
      setIsReady(true);
      if (!playbackAttempted) {
        playbackAttempted = true;
        void attemptAutoplay();
      }
    };

    const handleEnded = () => {
      if (!effectActive) return;
      finishSplash();
    };

    const handleError = () => {
      if (!effectActive || isFinishedRef.current) return;
      setUseCanvasFallback(true);
    };

    video.addEventListener("loadeddata", handleReady);
    video.addEventListener("canplay", handleReady);
    video.addEventListener("ended", handleEnded);
    video.addEventListener("error", handleError);

    if (video.readyState >= 2) {
      handleReady();
    } else {
      playbackAttempted = true;
      void attemptAutoplay();
    }

    const tick = (now: number) => {
      if (!effectActive || isFinishedRef.current) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTimestamp) / 1000));
      lastTimestamp = now;

      const duration =
        Number.isFinite(video.duration) && video.duration > 0
          ? video.duration
          : FALLBACK_DURATION_MS / 1000;

      const targetProgress = Math.min(
        1,
        Math.max(0, video.currentTime / duration),
      );
      const factor = 1 - Math.exp(-18 * dt);
      smoothProgress += (targetProgress - smoothProgress) * factor;

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${smoothProgress.toFixed(5)})`;
      }

      if (
        video.ended ||
        (duration > 0 && video.currentTime >= duration - 0.04)
      ) {
        finishSplash();
        return;
      }

      rafIdRef.current = requestAnimationFrame(tick);
    };

    rafIdRef.current = requestAnimationFrame(tick);

    const safetyTimer = window.setTimeout(() => {
      if (effectActive && !isFinishedRef.current) {
        finishSplash();
      }
    }, FALLBACK_DURATION_MS + 3500);

    return () => {
      effectActive = false;
      window.clearTimeout(safetyTimer);
      video.removeEventListener("loadeddata", handleReady);
      video.removeEventListener("canplay", handleReady);
      video.removeEventListener("ended", handleEnded);
      video.removeEventListener("error", handleError);

      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [isVisible, useCanvasFallback, finishSplash]);

  // Resilient <canvas> fallback synchronized directly to audio.currentTime
  useEffect(() => {
    if (!isVisible || !useCanvasFallback) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { alpha: false });
    if (!canvas || !ctx) return;

    canvas.width = 1280;
    canvas.height = 720;

    let cancelled = false;
    const frames = new Array<ImageBitmap | null>(TOTAL_FRAMES).fill(null);

    const loadFrame = async (index: number) => {
      const url = `/Frames/frame_${String(index + 1).padStart(3, "0")}.webp`;
      try {
        const res = await fetch(url);
        const blob = await res.blob();
        if (cancelled) return;
        const bitmap = await createImageBitmap(blob);
        if (cancelled) {
          bitmap.close();
          return;
        }
        frames[index] = bitmap;
        if (index === 0) setIsReady(true);
      } catch {
        // Ignore individual frame load errors.
      }
    };

    const loadAll = async () => {
      const BATCH = 6;
      for (let i = 0; i < TOTAL_FRAMES && !cancelled; i += BATCH) {
        await Promise.all(
          Array.from(
            { length: Math.min(BATCH, TOTAL_FRAMES - i) },
            (_, offset) => loadFrame(i + offset),
          ),
        );
      }
    };

    void loadAll();

    // Force-play audio immediately for fallback sync
    const audio = audioRef.current;
    if (audio && !isMutedRef.current) {
      audio.muted = false;
      try {
        audio.volume = 1;
      } catch {
        // Ignore read-only volume.
      }
      void audio
        .play()
        .then(() => {
          needsUnlockRef.current = false;
          setNeedsAudioUnlock(false);
        })
        .catch(() => {
          needsUnlockRef.current = true;
          setNeedsAudioUnlock(true);
        });
    }

    let startTime: number | null = null;

    const animate = (now: number) => {
      if (cancelled || isFinishedRef.current) return;
      if (startTime === null) startTime = now;

      const audioEl = audioRef.current;
      const elapsedSeconds =
        audioEl && !audioEl.paused && audioEl.currentTime > 0
          ? audioEl.currentTime
          : (now - startTime) / 1000;

      const progress = Math.min(1, elapsedSeconds / (FALLBACK_DURATION_MS / 1000));
      const exactFrame = timeToFrameIndex(elapsedSeconds);
      const baseIndex = Math.floor(exactFrame);
      const nextIndex = Math.min(TOTAL_FRAMES - 1, baseIndex + 1);
      const blend = exactFrame - baseIndex;

      const baseFrame = frames[baseIndex];
      const nextFrame = frames[nextIndex];

      if (baseFrame) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(baseFrame, 0, 0, canvas.width, canvas.height);

        if (nextFrame && nextIndex !== baseIndex && blend > 0.005) {
          ctx.globalAlpha = blend;
          ctx.drawImage(nextFrame, 0, 0, canvas.width, canvas.height);
          ctx.globalAlpha = 1;
        }
      }

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${progress.toFixed(5)})`;
      }

      if (progress >= 1) {
        finishSplash();
        return;
      }

      rafIdRef.current = requestAnimationFrame(animate);
    };

    rafIdRef.current = requestAnimationFrame(animate);

    return () => {
      cancelled = true;
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      frames.forEach((f) => {
        if (f) f.close();
      });
    };
  }, [isVisible, useCanvasFallback, finishSplash]);

  useEffect(() => {
    return () => {
      cancelFade();
      if (exitTimeoutRef.current !== null) {
        window.clearTimeout(exitTimeoutRef.current);
      }
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, [cancelFade]);

  if (!isVisible) return null;

  const showSoundBlocked = needsAudioUnlock && !isMuted && !isHiding;

  return (
    <>
      {useCanvasFallback && (
        <audio
          ref={audioRef}
          src={AUDIO_PATH}
          preload="auto"
          loop={false}
          muted={isMuted}
        />
      )}

      <div
        id="splash"
        onClick={finishSplash}
        role="button"
        tabIndex={0}
        aria-label="SPARK intro splash screen. Click or press Escape to skip."
        className={`
          fixed inset-0 z-[9999]
          flex items-center justify-center
          bg-black cursor-pointer select-none
          overflow-hidden touch-none
          transform-gpu will-change-[opacity,transform]
          transition-[opacity,transform] duration-[820ms]
          ease-[cubic-bezier(0.22,1,0.36,1)]
          ${
            isHiding
              ? "opacity-0 scale-[1.03] pointer-events-none"
              : "opacity-100 scale-100"
          }
        `}
      >
        {/* Sound control (highlights cleanly if browser blocks autoplay with audio) */}
        <button
          type="button"
          onClick={toggleMute}
          aria-label={
            isMuted || showSoundBlocked
              ? "Unmute splash sound"
              : "Mute splash sound"
          }
          title={
            isMuted || showSoundBlocked ? "Tap for sound" : "Mute sound"
          }
          className={`
            absolute top-6 right-6 z-20
            flex items-center gap-2 rounded-full
            border backdrop-blur-md active:scale-95
            transition-all duration-300 ease-out
            focus:outline-none focus:ring-2 focus:ring-crimson/60
            ${
              showSoundBlocked
                ? "px-3.5 py-2 bg-crimson/25 hover:bg-crimson/35 border-crimson/60 text-white shadow-[0_0_20px_rgba(225,29,72,0.35)]"
                : "p-2.5 bg-white/10 hover:bg-white/20 border-white/15 hover:border-white/30 text-white"
            }
            ${isHiding ? "opacity-0 scale-90" : "opacity-100 scale-100"}
          `}
        >
          {isMuted || showSoundBlocked ? (
            <VolumeX className="w-5 h-5 text-white/90" />
          ) : (
            <Volume2 className="w-5 h-5 text-white" />
          )}
          {showSoundBlocked && (
            <span className="text-xs font-medium tracking-wide whitespace-nowrap">
              Tap for sound
            </span>
          )}
        </button>

        {/* Direct GPU-promoted 60fps video with sample-accurate embedded audio */}
        {!useCanvasFallback ? (
          <video
            ref={videoRef}
            src={VIDEO_PATH}
            poster={POSTER_PATH}
            playsInline
            autoPlay
            preload="auto"
            disablePictureInPicture
            disableRemotePlayback
            aria-hidden="true"
            className={`
              absolute inset-0 w-full h-full
              object-contain
              pointer-events-none select-none
              transform-gpu will-change-[opacity,transform]
              transition-[opacity,transform] duration-[550ms]
              ease-[cubic-bezier(0.22,1,0.36,1)]
              ${
                isHiding
                  ? "opacity-0 scale-[1.03]"
                  : isReady
                    ? "opacity-100 scale-100"
                    : "opacity-100 scale-[1.01]"
              }
            `}
          />
        ) : (
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className={`
              absolute inset-0 w-full h-full
              object-contain pointer-events-none select-none
              transform-gpu will-change-[opacity,transform]
              transition-[opacity,transform] duration-[550ms]
              ease-[cubic-bezier(0.22,1,0.36,1)]
              ${
                isHiding
                  ? "opacity-0 scale-[1.03]"
                  : isReady
                    ? "opacity-100 scale-100"
                    : "opacity-0 scale-[1.01]"
              }
            `}
          />
        )}

        {/* GPU-composited progress bar + subtle skip prompt */}
        <div
          className={`
            absolute bottom-8 left-1/2 -translate-x-1/2 z-10
            flex flex-col items-center gap-3
            pointer-events-none
            transition-opacity duration-500 ease-out
            ${isHiding ? "opacity-0" : "opacity-100"}
          `}
        >
          <div
            id="progress"
            className="w-[120px] h-[2px] rounded-full bg-white/15 overflow-hidden"
          >
            <div
              ref={progressBarRef}
              id="progress-bar"
              style={{ transform: "scaleX(0)" }}
              className="w-full h-full origin-left bg-white rounded-full will-change-transform shadow-[0_0_8px_rgba(255,255,255,0.85)]"
            />
          </div>

          <span
            className={`
              text-[11px] tracking-[0.22em] uppercase text-white/45 font-medium
              transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]
              ${
                showHint && !isHiding
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-1"
              }
            `}
          >
            Click or press Esc to skip
          </span>
        </div>
      </div>
    </>
  );
}
