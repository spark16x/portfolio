"use client";

import React, { useRef, useCallback } from "react";
import { flushSync } from "react-dom";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AnimatedThemeTogglerProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> {
  theme?: "dark" | "light";
  onThemeChange?: (theme: "dark" | "light") => void;
  className?: string;
}

export function AnimatedThemeToggler({
  theme,
  onThemeChange,
  className,
  ...props
}: AnimatedThemeTogglerProps) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  const isDark =
    theme !== undefined
      ? theme === "dark"
      : typeof document !== "undefined" &&
        document.documentElement.classList.contains("dark");

  const handleToggle = useCallback(() => {
    const button = buttonRef.current;
    const nextTheme: "dark" | "light" = isDark ? "light" : "dark";

    const applyTheme = () => {
      if (typeof document !== "undefined") {
        document.documentElement.classList.toggle("dark", nextTheme === "dark");
        document.documentElement.classList.toggle(
          "light",
          nextTheme === "light",
        );
      }
      onThemeChange?.(nextTheme);
    };

    const doc = document as Document & {
      startViewTransition?: (callback: () => void) => { ready: Promise<void> };
    };

    if (
      !button ||
      typeof document === "undefined" ||
      !doc.startViewTransition ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      applyTheme();
      return;
    }

    const { top, left, width, height } = button.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const right = window.innerWidth - left;
    const bottom = window.innerHeight - top;
    const maxRadius = Math.hypot(Math.max(left, right), Math.max(top, bottom));

    const transition = doc.startViewTransition(() => {
      flushSync(() => {
        applyTheme();
      });
    });

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${maxRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 550,
            easing: " cubic-bezier(0.22, 1, 0.36, 1)".trim(),
            pseudoElement: "::view-transition-new(root)",
          },
        );
      })
      .catch(() => {
        // Fallback if view transition animation is interrupted.
      });
  }, [isDark, onThemeChange]);

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={handleToggle}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={cn(
        "relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-outline-variant bg-surface-container-lowest text-primary transition-all duration-200 hover:border-crimson/50 hover:text-crimson hover:bg-crimson-soft active:scale-95 focus:outline-none",
        className,
      )}
      {...props}
    >
      <Sun
        className={cn(
          "h-4 w-4 transition-all duration-300",
          isDark
            ? "rotate-0 scale-100 opacity-100"
            : "-rotate-90 scale-0 opacity-0 absolute",
        )}
      />
      <Moon
        className={cn(
          "h-4 w-4 transition-all duration-300",
          !isDark
            ? "rotate-0 scale-100 opacity-100"
            : "rotate-90 scale-0 opacity-0 absolute",
        )}
      />
      <span className="sr-only">Toggle theme</span>
    </button>
  );
}

export default AnimatedThemeToggler;
