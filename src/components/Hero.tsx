import React from "react";
import Typewriter from "./Typewriter";
import MagneticButton from "./MagneticButton";
import ReflectiveCard from "./ReflectiveCard";
import { BadgeCheck, Fingerprint, Github, Instagram } from "lucide-react";
import { cn } from "@/lib/utils";
import { DotPattern } from "@/registry/magicui/dot-pattern";

interface HeroProps {
  theme?: "dark" | "light";
}

export default function Hero({ theme = "dark" }: HeroProps) {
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

      <div className="relative z-10 flex-1 flex justify-center md:justify-end p-4">
        <div className="relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-4 rounded-[36px] bg-crimson/15 blur-2xl"
          />
          <ReflectiveCard
            theme={theme}
            backgroundImage="/assets/images/char.jpeg"
            backgroundPosition="50% 18%"
            tint="#ffffff"
            statusColor={theme === "dark" ? "#e11d48" : "#be123c"}
            metalness={0.9}
            roughness={0.28}
            blurStrength={6}
            shine={1.15}
            glare={0.65}
            webcam={false}
            width={320}
            height={430}
            radius={24}
          >
            <div className="reflective-card__header">
              <span className="reflective-card__badge">
                <BadgeCheck className="w-4 h-4 text-crimson" strokeWidth={1.8} />
                Spark
              </span>
              <span className="reflective-card__status">
                <span className="reflective-card__dot" />
                Available
              </span>
            </div>

            <div className="reflective-card__identity">
              <h3 className="reflective-card__name">Pratham Vig</h3>
              <p className="reflective-card__role">Creative Web Developer</p>
            </div>

            <div className="reflective-card__footer">
              <div className="reflective-card__id">
                <span className="reflective-card__label">Instagram</span>
                <span className="reflective-card__value">@spark16x</span>
              </div>
              <span className="reflective-card__tile">
                <Fingerprint className="w-[22px] h-[22px]" strokeWidth={1.6} />
              </span>
            </div>
          </ReflectiveCard>
        </div>
      </div>
    </section>
  );
}
