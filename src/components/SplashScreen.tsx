import React, { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

const VIDEO_PATH = "/assets/video/splash.mp4";
const AUDIO_PATH = "/audio/spark.mp3";
const STORAGE_KEY = "has_seen_spark_splash";

const TOTAL_FRAMES = 100;
const FALLBACK_DURATION_MS = 9800;
const EXIT_DURATION_MS = 880;
const AUDIO_FADE_IN_MS = 280;
const AUDIO_FADE_OUT_MS = 580;

export default function SplashScreen() {
  const [isVisible, setIsVisible] = useState<boolean>(() => {
    try {
      return !sessionStorage.getItem(STORAGE_KEY);
    } catch {
      return true;
    }
  });

  const [isReady, setIsReady] = useState(false);
  const [isHiding, setIsHiding] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [useCanvasFallback, setUseCanvasFallback] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const isFinishedRef = useRef(false);
  const isMutedRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);
  const audioFadeRafRef = useRef<number | null>(null);
  const exitTimeoutRef = useRef<number | null>(null);

  const markSessionStorage = useCallback(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, "true");
    } catch {
      // Session storage may be unavailable.
    }
  }, []);

  const cancelAudioFade = useCallback(() => {
    if (audioFadeRafRef.current !== null) {
      cancelAnimationFrame(audioFadeRafRef.current);
      audioFadeRafRef.current = null;
    }
  }, []);

  const rampAudioVolume = useCallback(
    (targetVolume: number, durationMs: number, onComplete?: () => void) => {
      const audio = audioRef.current;
      if (!audio) {
        onComplete?.();
        return;
      }

      cancelAudioFade();

      const startVolume = audio.volume;
      const startTime = performance.now();

      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / Math.max(1, durationMs));
        // Smooth cubic ease-out curve for natural volume transition
        const eased = 1 - Math.pow(1 - t, 3);
        const nextVol = Math.max(
          0,
          Math.min(1, startVolume + (targetVolume - startVolume) * eased)
        );

        try {
          audio.volume = nextVol;
        } catch {
          // Ignore mobile browsers where volume is read-only.
        }

        if (t < 1) {
          audioFadeRafRef.current = requestAnimationFrame(step);
        } else {
          audioFadeRafRef.current = null;
          onComplete?.();
        }
      };

      audioFadeRafRef.current = requestAnimationFrame(step);
    },
    [cancelAudioFade]
  );

  const startAudio = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || isFinishedRef.current) return;

    audio.muted = isMutedRef.current;

    // Keep audio tightly synced with video playback position
    const video = videoRef.current;
    if (video && Number.isFinite(video.currentTime)) {
      const drift = Math.abs(audio.currentTime - video.currentTime);
      if (drift > 0.12 && video.currentTime < (audio.duration || 10)) {
        try {
          audio.currentTime = video.currentTime;
        } catch {
          // Ignore seeking before metadata loads.
        }
      }
    }

    if (audio.paused) {
      try {
        audio.volume = 0;
      } catch {
        // Ignore read-only volume.
      }
      void audio
        .play()
        .then(() => {
          if (!isFinishedRef.current && !isMutedRef.current) {
            rampAudioVolume(1, AUDIO_FADE_IN_MS);
          }
        })
        .catch(() => {
          // Autoplay with sound may be blocked until first user gesture.
        });
    } else if (!isMutedRef.current && audio.volume < 0.99) {
      rampAudioVolume(1, AUDIO_FADE_IN_MS);
    }
  }, [rampAudioVolume]);

  const fadeOutAndStopAudio = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      try {
        audio.currentTime = 0;
      } catch {
        // Ignore seeking errors.
      }
      return;
    }

    rampAudioVolume(0, AUDIO_FADE_OUT_MS, () => {
      audio.pause();
      try {
        audio.currentTime = 0;
      } catch {
        // Ignore seeking errors.
      }
    });
  }, [rampAudioVolume]);

  const toggleMute = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();

      setIsMuted((previous) => {
        const next = !previous;
        isMutedRef.current = next;

        const audio = audioRef.current;
        if (audio) {
          if (next) {
            rampAudioVolume(0, 180, () => {
              audio.muted = true;
            });
          } else {
            audio.muted = false;
            if (!isFinishedRef.current) {
              startAudio();
            }
          }
        }

        return next;
      });
    },
    [rampAudioVolume, startAudio]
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

    fadeOutAndStopAudio();
    markSessionStorage();
    setIsHiding(true);

    exitTimeoutRef.current = window.setTimeout(() => {
      setIsVisible(false);
    }, EXIT_DURATION_MS);
  }, [fadeOutAndStopAudio, markSessionStorage]);

  // Prevent background scrolling without toggling body overflow (zero scrollbar layout shift).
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

  // Gentle delayed skip hint fade-in
  useEffect(() => {
    if (!isVisible) return;

    const hintTimer = window.setTimeout(() => {
      if (!isFinishedRef.current) {
        setShowHint(true);
      }
    }, 1100);

    return () => window.clearTimeout(hintTimer);
  }, [isVisible]);

  // Primary 60fps hardware-decoded video playback + damped 120Hz progress indicator
  useEffect(() => {
    if (!isVisible || useCanvasFallback) return;

    isFinishedRef.current = false;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (reducedMotion) {
      finishSplash();
      return;
    }

    const video = videoRef.current;
    if (!video) return;

    // Attempt autoplay audio immediately and unlock on first gesture if blocked
    startAudio();
    const unlockAudio = () => startAudio();
    window.addEventListener("pointerdown", unlockAudio, { once: true });
    window.addEventListener("keydown", unlockAudio, { once: true });

    let smoothProgress = 0;
    let lastTimestamp = performance.now();
    let playbackStarted = false;

    const ensureVideoPlaying = () => {
      if (isFinishedRef.current || !video) return;
      video.muted = true;
      void video.play().catch(() => {
        // Fallback if video autoplay is somehow rejected
        setUseCanvasFallback(true);
      });
    };

    const handleReady = () => {
      if (!playbackStarted) {
        playbackStarted = true;
        setIsReady(true);
        ensureVideoPlaying();
        startAudio();
      }
    };

    const handleEnded = () => {
      finishSplash();
    };

    const handleError = () => {
      setUseCanvasFallback(true);
    };

    video.addEventListener("loadeddata", handleReady);
    video.addEventListener("canplay", handleReady);
    video.addEventListener("playing", handleReady);
    video.addEventListener("ended", handleEnded);
    video.addEventListener("error", handleError);

    if (video.readyState >= 2) {
      handleReady();
    } else {
      ensureVideoPlaying();
    }

    // Frame-rate-independent exponentially smoothed progress loop (GPU scaleX only)
    const tick = (now: number) => {
      if (isFinishedRef.current) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTimestamp) / 1000));
      lastTimestamp = now;

      const duration =
        Number.isFinite(video.duration) && video.duration > 0
          ? video.duration
          : FALLBACK_DURATION_MS / 1000;

      const targetProgress = Math.min(1, Math.max(0, video.currentTime / duration));
      // Exponential smoothing prevents stepped video.currentTime ticks on 120Hz screens
      const factor = 1 - Math.exp(-16 * dt);
      smoothProgress += (targetProgress - smoothProgress) * factor;

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${smoothProgress.toFixed(5)})`;
      }

      // Begin gentle dissolve right as final wordmark settles
      if (video.ended || (duration > 0 && video.currentTime >= duration - 0.04)) {
        finishSplash();
        return;
      }

      rafIdRef.current = requestAnimationFrame(tick);
    };

    rafIdRef.current = requestAnimationFrame(tick);

    // Safety fallback if video stalls completely
    const safetyTimer = window.setTimeout(() => {
      if (!isFinishedRef.current) {
        finishSplash();
      }
    }, FALLBACK_DURATION_MS + 3500);

    return () => {
      window.clearTimeout(safetyTimer);
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);

      video.removeEventListener("loadeddata", handleReady);
      video.removeEventListener("canplay", handleReady);
      video.removeEventListener("playing", handleReady);
      video.removeEventListener("ended", handleEnded);
      video.removeEventListener("error", handleError);

      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [isVisible, useCanvasFallback, finishSplash, startAudio]);

  // Resilient GPU-accelerated <canvas> fallback with sub-frame blending if video fails
  useEffect(() => {
    if (!isVisible || !useCanvasFallback) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { alpha: false });
    if (!canvas || !ctx) return;

    canvas.width = 1280;
    canvas.height = 720;

    let cancelled = false;
    const frames = new Array<ImageBitmap | HTMLImageElement | null>(
      TOTAL_FRAMES
    ).fill(null);

    const loadFrame = async (index: number) => {
      const url = `/Frames/frame_${String(index + 1).padStart(3, "0")}.png`;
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
            (_, offset) => loadFrame(i + offset)
          )
        );
      }
    };

    void loadAll();
    startAudio();

    let startTime: number | null = null;

    const animate = (now: number) => {
      if (cancelled || isFinishedRef.current) return;
      if (startTime === null) startTime = now;

      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / FALLBACK_DURATION_MS);
      const exactFrame = progress * (TOTAL_FRAMES - 1);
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
        if (f && "close" in f) f.close();
      });
    };
  }, [isVisible, useCanvasFallback, finishSplash, startAudio]);

  // Cleanup timers and audio on unmount
  useEffect(() => {
    return () => {
      cancelAudioFade();
      if (exitTimeoutRef.current !== null) {
        window.clearTimeout(exitTimeoutRef.current);
      }
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, [cancelAudioFade]);

  if (!isVisible) return null;

  return (
    <>
      <audio
        ref={audioRef}
        src={AUDIO_PATH}
        preload="auto"
        loop={false}
        muted={isMuted}
      />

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
          will-change-[opacity,transform,filter]
          transition-[opacity,transform,filter] duration-[850ms]
          ease-[cubic-bezier(0.22,1,0.36,1)]
          ${
            isHiding
              ? "opacity-0 scale-[1.035] blur-[6px] pointer-events-none"
              : "opacity-100 scale-100 blur-0"
          }
        `}
      >
        {/* Sound control */}
        <button
          type="button"
          onClick={toggleMute}
          aria-label={isMuted ? "Unmute splash sound" : "Mute splash sound"}
          title={isMuted ? "Unmute sound" : "Mute sound"}
          className={`
            absolute top-6 right-6 z-20
            p-2.5 rounded-full
            bg-white/10 hover:bg-white/20 active:scale-95
            border border-white/15 hover:border-white/30
            text-white backdrop-blur-md
            transition-all duration-300 ease-out
            focus:outline-none focus:ring-2 focus:ring-white/40
            ${isHiding ? "opacity-0 scale-90" : "opacity-100 scale-100"}
          `}
        >
          {isMuted ? (
            <VolumeX className="w-5 h-5 text-white/70" />
          ) : (
            <Volume2 className="w-5 h-5 text-white" />
          )}
        </button>

        {/* Hardware-accelerated 60fps interpolated video (with seamless black blending) */}
        {!useCanvasFallback ? (
          <video
            ref={videoRef}
            src={VIDEO_PATH}
            muted
            playsInline
            autoPlay
            preload="auto"
            disablePictureInPicture
            disableRemotePlayback
            aria-hidden="true"
            className={`
              absolute inset-0 w-full h-full
              object-contain mix-blend-screen
              pointer-events-none select-none
              transform-gpu will-change-[opacity,transform]
              transition-[opacity,transform] duration-[600ms]
              ease-[cubic-bezier(0.22,1,0.36,1)]
              ${
                isHiding
                  ? "opacity-0 scale-[1.04]"
                  : isReady
                    ? "opacity-100 scale-100"
                    : "opacity-0 scale-[1.015]"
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
              transition-[opacity,transform] duration-[600ms]
              ease-[cubic-bezier(0.22,1,0.36,1)]
              ${
                isHiding
                  ? "opacity-0 scale-[1.04]"
                  : isReady
                    ? "opacity-100 scale-100"
                    : "opacity-0 scale-[1.015]"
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
              text-[11px] tracking-[0.22em] uppercase text-white/40 font-medium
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
