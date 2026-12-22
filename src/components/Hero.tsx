import React, { useEffect, useRef } from "react";
import Typewriter from "./Typewriter";
import MagneticButton from "./MagneticButton";
import { Code, Bot, Github, Instagram } from "lucide-react";
import { subscribeToDeviceOrientation, isMobileDevice } from "./TiltCard";
import { cn } from "@/lib/utils";
import { DotPattern } from "@/registry/magicui/dot-pattern";

const MAX_HERO_TILT = 18;

export default function Hero() {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({
    targetX: 0,
    targetY: 0,
    currentX: 0,
    currentY: 0,
    isHovering: false,
    rafId: 0,
    lastTime: 0,
  });
  const startLoopRef = useRef<() => void>(() => {});

  useEffect(() => {
    const prefersReducedMotion = () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const tick = (now: number) => {
      const card = cardRef.current;
      const s = stateRef.current;
      if (!card || prefersReducedMotion()) {
        if (card) card.style.transform = "";
        s.rafId = 0;
        s.lastTime = 0;
        return;
      }

      const dt = s.lastTime
        ? Math.min(0.05, Math.max(0.001, (now - s.lastTime) / 1000))
        : 1 / 60;
      s.lastTime = now;

      const stiffness = s.isHovering ? 15 : 8;
      const factor = 1 - Math.exp(-stiffness * dt);

      s.currentX += (s.targetX - s.currentX) * factor;
      s.currentY += (s.targetY - s.currentY) * factor;

      if (
        Math.abs(s.targetX - s.currentX) < 0.01 &&
        Math.abs(s.targetY - s.currentY) < 0.01
      ) {
        s.currentX = s.targetX;
        s.currentY = s.targetY;
        if (!s.isHovering && s.targetX === 0 && s.targetY === 0) {
          card.style.transform = "";
        } else {
          card.style.transform = `rotateX(${s.currentX.toFixed(3)}deg) rotateY(${s.currentY.toFixed(3)}deg)`;
        }
        s.rafId = 0;
        s.lastTime = 0;
        return;
      }

      card.style.transform = `rotateX(${s.currentX.toFixed(3)}deg) rotateY(${s.currentY.toFixed(3)}deg)`;
      s.rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      const s = stateRef.current;
      if (!s.rafId) {
        s.lastTime = performance.now();
        s.rafId = requestAnimationFrame(tick);
      }
    };

    startLoopRef.current = startLoop;

    let unsubscribe = () => {};
    if (isMobileDevice()) {
      unsubscribe = subscribeToDeviceOrientation(({ normX, normY }) => {
        if (prefersReducedMotion() || stateRef.current.isHovering) return;
        const s = stateRef.current;
        s.targetX = normX * -14;
        s.targetY = normY * 14;
        startLoop();
      });
    }

    return () => {
      unsubscribe();
      const s = stateRef.current;
      if (s.rafId) {
        cancelAnimationFrame(s.rafId);
        s.rafId = 0;
      }
    };
  }, []);

  const handlePointerEnterCard = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    stateRef.current.isHovering = true;
    startLoopRef.current();
  };

  const handlePointerMoveCard = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const normX = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
    const normY = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));

    const s = stateRef.current;
    s.isHovering = true;
    s.targetX = normY * -MAX_HERO_TILT;
    s.targetY = normX * MAX_HERO_TILT;
    startLoopRef.current();
  };

  const handlePointerLeaveCard = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    const s = stateRef.current;
    s.isHovering = false;
    s.targetX = 0;
    s.targetY = 0;
    startLoopRef.current();
  };

  return (
    <section
      className="relative min-h-none md:min-h-[calc(100vh-80px)] flex flex-col md:flex-row items-center justify-between py-lg md:py-xl gap-lg md:gap-xl"
      id="home"
    >
      <DotPattern
        className={cn(
          "[mask-image:radial-gradient(380px_circle_at_center,white,transparent)]",
        )}
      />

      <div className="relative z-10 flex-1 space-y-md">
        <p className="font-headline-md text-headline-md text-on-surface">
          Hi, It's <span className="font-bold text-crimson">Spark</span>
        </p>
        <h1 className="font-display-xl-mobile md:font-display-xl text-display-xl-mobile md:text-display-xl max-w-2xl leading-tight text-on-surface">
          I'm a <br />
          <Typewriter />
        </h1>
        <p className="font-body-lg text-body-lg text-secondary max-w-xl">
          A student and web developer building modern, experimental, and
          AI-powered experiences. I enjoy experimenting, learning quickly, and
          shipping ideas that feel both useful and creative.
        </p>

        <div className="flex flex-wrap gap-sm pt-sm items-center">
          <MagneticButton
            href="https://www.fiverr.com/s/Q7Lj2de"
            target="_blank"
            rel="noopener noreferrer"
            variant="inverse"
            className="bg-crimson text-white px-xl py-md rounded-full font-label-sm text-label-sm active:scale-95 shadow-md shadow-crimson/25 inline-block text-center"
          >
            <span>Let's work together</span>
          </MagneticButton>

          <MagneticButton
            href="https://github.com/spark16x"
            target="_blank"
            rel="noopener noreferrer"
            ariaLabel="GitHub"
            variant="primary"
            className="bg-surface-container-lowest border border-outline-variant text-primary w-12 h-12 flex items-center justify-center rounded-full active:scale-95"
          >
            <Github className="w-5 h-5 text-primary" />
          </MagneticButton>

          <MagneticButton
            href="https://instagram.com/spark16x"
            target="_blank"
            rel="noopener noreferrer"
            ariaLabel="Instagram"
            variant="primary"
            className="bg-surface-container-lowest border border-outline-variant text-primary w-12 h-12 flex items-center justify-center rounded-full active:scale-95"
          >
            <Instagram className="w-5 h-5 text-primary" />
          </MagneticButton>
        </div>
      </div>

      <div
        className="relative z-10 flex-1 flex justify-center md:justify-end p-4"
        style={{ perspective: "1200px" }}
      >
        <div
          ref={cardRef}
          id="profile-card"
          onPointerEnter={handlePointerEnterCard}
          onPointerMove={handlePointerMoveCard}
          onPointerLeave={handlePointerLeaveCard}
          className="relative w-64 h-64 sm:w-72 sm:h-72 md:w-88 md:h-88 aspect-square group cursor-pointer"
          style={{
            transformStyle: "preserve-3d",
          }}
        >
          {/* Card Background Layer */}
          <div
            className="absolute inset-0 bg-crimson/90 border border-crimson/40 rounded-3xl shadow-2xl shadow-crimson/20 transition-transform duration-500"
            style={{ transform: "translateZ(-35px) rotate(6deg)" }}
          />

          {/* Image Layer */}
          <div
            className="relative w-full h-full aspect-square rounded-3xl overflow-hidden shadow-2xl border border-outline-variant"
            style={{ transform: "translateZ(25px)" }}
          >
            <img
              className="w-full h-full object-cover object-[50%_20%] grayscale hover:grayscale-0 transition-all duration-500"
              alt="Portrait of Pratham (Spark)"
              src="/assets/images/char.jpeg"
              referrerPolicy="no-referrer"
            />
          </div>

          {/* Floating Badges */}
          <div
            className="absolute -top-3 -left-3 md:-top-4 md:-left-4 glass px-4 py-2 rounded-full shadow-2xl text-xs font-bold font-code text-primary flex items-center gap-2 border border-crimson/30 pointer-events-none z-20"
            style={{ transform: "translateZ(55px)" }}
          >
            <Code className="w-4 h-4 text-crimson" /> Web Dev
          </div>

          <div
            className="absolute -bottom-3 -right-3 md:-bottom-4 md:-right-4 glass px-4 py-2 rounded-full shadow-2xl text-xs font-bold font-code text-primary flex items-center gap-2 border border-crimson/30 pointer-events-none z-20"
            style={{ transform: "translateZ(65px)" }}
          >
            <Bot className="w-4 h-4 text-crimson" /> AI Builder
          </div>
        </div>
      </div>
    </section>
  );
}
