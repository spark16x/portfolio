import React, { useState, useEffect } from "react";
import Typewriter from "./Typewriter";
import MagneticButton from "./MagneticButton";
import { Code, Bot, Github, Instagram } from "lucide-react";
import { subscribeToDeviceOrientation, isMobileDevice } from "./TiltCard";
import { cn } from "@/lib/utils";
import { DotPattern } from "@/registry/magicui/dot-pattern";

export interface CardTilt {
  rotateX: string | number;
  rotateY: string | number;
}

export default function Hero() {
  const [profileCardTilt, setProfileCardTilt] = useState<CardTilt>({
    rotateX: 0,
    rotateY: 0,
  });

  useEffect(() => {
    if (!isMobileDevice()) return;

    const unsubscribe = subscribeToDeviceOrientation(({ normX, normY }) => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const tiltX = (normX * -18).toFixed(2);
      const tiltY = (normY * 18).toFixed(2);

      setProfileCardTilt({ rotateX: tiltX, rotateY: tiltY });
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const handleMouseMoveCard = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isMobileDevice() || window.innerWidth < 768) return;
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const cardX = e.clientX - rect.left;
    const cardY = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const tiltX = (((cardY - centerY) / centerY) * -22).toFixed(2);
    const tiltY = (((cardX - centerX) / centerX) * 22).toFixed(2);

    setProfileCardTilt({ rotateX: tiltX, rotateY: tiltY });
  };

  const handleMouseLeaveCard = () => {
    if (isMobileDevice()) return;
    setProfileCardTilt({ rotateX: 0, rotateY: 0 });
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
            href="https://instagram.com/spark16.x"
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
          id="profile-card"
          onMouseMove={handleMouseMoveCard}
          onMouseLeave={handleMouseLeaveCard}
          className="relative w-64 h-64 sm:w-72 sm:h-72 md:w-88 md:h-88 aspect-square group cursor-pointer"
          style={{
            transformStyle: "preserve-3d",
            transform: `rotateX(${profileCardTilt.rotateX}deg) rotateY(${profileCardTilt.rotateY}deg)`,
            transition: "transform 0.15s cubic-bezier(0.23, 1, 0.32, 1)",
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
