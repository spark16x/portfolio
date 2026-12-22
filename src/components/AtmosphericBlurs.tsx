import React, { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { DotPattern } from "@/registry/magicui/dot-pattern";
import { isMobileDevice, subscribeToDeviceOrientation } from "./TiltCard";

export default function AtmosphericBlurs() {
  const blur1Ref = useRef<HTMLDivElement | null>(null);
  const blur2Ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let rafId = 0;

    const handleMouseMove = (e: MouseEvent) => {
      if (isMobileDevice()) return;
      targetX = (e.clientX - window.innerWidth / 2) / (window.innerWidth / 2);
      targetY = (e.clientY - window.innerHeight / 2) / (window.innerHeight / 2);
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });

    const unsubscribeOrientation = subscribeToDeviceOrientation(
      ({ normX, normY }) => {
        if (!isMobileDevice()) return;
        targetX = normY;
        targetY = normX;
      },
    );

    const animate = () => {
      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;

      if (blur1Ref.current) {
        blur1Ref.current.style.setProperty(
          "--px",
          `${(currentX * -35).toFixed(2)}px`,
        );
        blur1Ref.current.style.setProperty(
          "--py",
          `${(currentY * -35).toFixed(2)}px`,
        );
      }

      if (blur2Ref.current) {
        blur2Ref.current.style.setProperty(
          "--px",
          `${(currentX * 30).toFixed(2)}px`,
        );
        blur2Ref.current.style.setProperty(
          "--py",
          `${(currentY * 30).toFixed(2)}px`,
        );
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      unsubscribeOrientation();
      cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <>
      {/* Fixed Global Magic UI DotPattern Backdrop */}
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
        <DotPattern
          className={cn(
            "[mask-image:radial-gradient(650px_circle_at_center,white,transparent)]",
          )}
        />
      </div>

      {/* Atmospheric Blurs */}
      <div
        ref={blur1Ref}
        className="fixed top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-crimson/15 dark:bg-crimson/20 blur-[130px] -z-10 animate-float pointer-events-none"
        data-parallax-speed="-35"
      />
      <div
        ref={blur2Ref}
        className="fixed bottom-[10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-crimson-bright/10 dark:bg-crimson/15 blur-[110px] -z-10 animate-float pointer-events-none"
        style={{ animationDelay: "-6s" }}
        data-parallax-speed="30"
      />
    </>
  );
}
