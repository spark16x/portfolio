import React, { useRef, useEffect } from "react";

export interface TiltCardProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
  perspective?: number;
  scale?: number;
  glare?: boolean;
  glareOpacity?: number;
}

type OrientationSubscriber = (angles: { normX: number; normY: number }) => void;

const subscribers = new Set<OrientationSubscriber>();
let isOrientationListening = false;
let initialBeta: number | null = null;
let initialGamma: number | null = null;
let permissionRequested = false;

export const isMobileDevice = (): boolean => {
  if (typeof window === "undefined") return false;
  const isCoarsePointer = window.matchMedia?.("(pointer: coarse)").matches;
  const isMobileUA =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent,
    );
  return (isMobileUA || Boolean(isCoarsePointer)) && window.innerWidth <= 1024;
};

function getScreenAngle(): number {
  if (typeof window === "undefined") return 0;
  if (window.screen?.orientation?.angle !== undefined) {
    return window.screen.orientation.angle;
  }
  const legacyAngle = (window as Window & { orientation?: number }).orientation;
  return typeof legacyAngle === "number" ? legacyAngle : 0;
}

function handleDeviceOrientation(e: DeviceOrientationEvent) {
  let beta = e.beta;
  let gamma = e.gamma;

  if (beta === null || beta === undefined || gamma === null || gamma === undefined) {
    return;
  }

  // Normalize pitch/roll according to screen rotation angle
  const angle = ((getScreenAngle() % 360) + 360) % 360;
  if (angle === 90) {
    const temp = beta;
    beta = -gamma;
    gamma = temp;
  } else if (angle === 270) {
    const temp = beta;
    beta = gamma;
    gamma = -temp;
  } else if (angle === 180) {
    beta = -beta;
    gamma = -gamma;
  }

  // Smooth resting baseline calibration to prevent jitter or drift
  if (initialBeta === null || initialGamma === null) {
    initialBeta = beta;
    initialGamma = gamma;
  } else {
    initialBeta += (beta - initialBeta) * 0.015;
    initialGamma += (gamma - initialGamma) * 0.015;
  }

  // Clamp relative tilt to [-24, 24] degrees mapped to [-1, 1]
  const normX = Math.max(-1, Math.min(1, (beta - initialBeta) / 24));
  const normY = Math.max(-1, Math.min(1, (gamma - initialGamma) / 24));

  subscribers.forEach((callback) => callback({ normX, normY }));
}

function initDeviceOrientationListener() {
  if (typeof window === "undefined" || isOrientationListening) return;
  isOrientationListening = true;

  // Bind a single orientation source to avoid double-firing conflicts on Android
  if (window.DeviceOrientationEvent) {
    window.addEventListener("deviceorientation", handleDeviceOrientation, {
      passive: true,
    });
  }

  // iOS 13+ explicit permission prompt on first gesture
  const doe = window.DeviceOrientationEvent as
    | (typeof DeviceOrientationEvent & {
        requestPermission?: () => Promise<"granted" | "denied">;
      })
    | undefined;

  if (doe && typeof doe.requestPermission === "function" && !permissionRequested) {
    const requestPermissionOnce = () => {
      if (permissionRequested) return;
      permissionRequested = true;
      doe
        .requestPermission?.()
        .catch(() => {
          // User declined or browser blocked motion sensors.
        });
    };
    window.addEventListener("touchend", requestPermissionOnce, { once: true });
    window.addEventListener("click", requestPermissionOnce, { once: true });
  }
}

function removeDeviceOrientationListener() {
  if (typeof window === "undefined" || !isOrientationListening) return;
  if (subscribers.size > 0) return;

  isOrientationListening = false;
  initialBeta = null;
  initialGamma = null;

  if (window.DeviceOrientationEvent) {
    window.removeEventListener("deviceorientation", handleDeviceOrientation);
  }
}

export function subscribeToDeviceOrientation(callback: OrientationSubscriber) {
  subscribers.add(callback);
  initDeviceOrientationListener();
  return () => {
    subscribers.delete(callback);
    removeDeviceOrientationListener();
  };
}

export default function TiltCard({
  children,
  className = "",
  maxTilt = 10,
  perspective = 1000,
  scale = 1.02,
  glare = true,
  glareOpacity = 0.14,
}: TiltCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const glareRef = useRef<HTMLDivElement | null>(null);

  const stateRef = useRef({
    targetX: 0,
    targetY: 0,
    targetScale: 1,
    targetGlareX: 50,
    targetGlareY: 50,
    targetGlareAlpha: 0,
    currentX: 0,
    currentY: 0,
    currentScale: 1,
    currentGlareX: 50,
    currentGlareY: 50,
    currentGlareAlpha: 0,
    isHovering: false,
    rafId: 0,
    lastTime: 0,
  });

  const startLoopRef = useRef<() => void>(() => {});

  useEffect(() => {
    const prefersReducedMotion = () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const applyFrame = () => {
      const card = cardRef.current;
      const glareEl = glareRef.current;
      const s = stateRef.current;
      if (!card) return;

      const settled =
        Math.abs(s.targetX - s.currentX) < 0.01 &&
        Math.abs(s.targetY - s.currentY) < 0.01 &&
        Math.abs(s.targetScale - s.currentScale) < 0.0005 &&
        Math.abs(s.targetGlareAlpha - s.currentGlareAlpha) < 0.005;

      if (settled && !s.isHovering && s.targetX === 0 && s.targetY === 0) {
        s.currentX = 0;
        s.currentY = 0;
        s.currentScale = 1;
        s.currentGlareAlpha = 0;
        card.style.transform = "";
        if (glareEl) glareEl.style.opacity = "0";
        s.rafId = 0;
        s.lastTime = 0;
        return;
      }

      if (settled) {
        s.currentX = s.targetX;
        s.currentY = s.targetY;
        s.currentScale = s.targetScale;
        s.currentGlareX = s.targetGlareX;
        s.currentGlareY = s.targetGlareY;
        s.currentGlareAlpha = s.targetGlareAlpha;
      }

      card.style.transform = `perspective(${perspective}px) rotateX(${s.currentX.toFixed(3)}deg) rotateY(${s.currentY.toFixed(3)}deg) scale3d(${s.currentScale.toFixed(4)}, ${s.currentScale.toFixed(4)}, 1)`;

      if (glareEl && glare) {
        glareEl.style.opacity = s.currentGlareAlpha.toFixed(3);
        glareEl.style.background = `radial-gradient(circle at ${s.currentGlareX.toFixed(1)}% ${s.currentGlareY.toFixed(1)}%, rgba(255, 255, 255, ${glareOpacity}), rgba(225, 29, 72, ${(glareOpacity * 0.45).toFixed(3)}) 38%, transparent 72%)`;
      }
    };

    const tick = (now: number) => {
      const s = stateRef.current;
      if (prefersReducedMotion()) {
        const card = cardRef.current;
        if (card) card.style.transform = "";
        if (glareRef.current) glareRef.current.style.opacity = "0";
        s.rafId = 0;
        s.lastTime = 0;
        return;
      }

      const dt = s.lastTime
        ? Math.min(0.05, Math.max(0.001, (now - s.lastTime) / 1000))
        : 1 / 60;
      s.lastTime = now;

      // Frame-rate-independent exponential smoothing: snappy response on enter, velvety settle on leave
      const stiffness = s.isHovering ? 16 : 9;
      const factor = 1 - Math.exp(-stiffness * dt);

      s.currentX += (s.targetX - s.currentX) * factor;
      s.currentY += (s.targetY - s.currentY) * factor;
      s.currentScale += (s.targetScale - s.currentScale) * factor;
      s.currentGlareX += (s.targetGlareX - s.currentGlareX) * factor;
      s.currentGlareY += (s.targetGlareY - s.currentGlareY) * factor;
      s.currentGlareAlpha += (s.targetGlareAlpha - s.currentGlareAlpha) * factor;

      applyFrame();

      if (
        Math.abs(s.targetX - s.currentX) >= 0.01 ||
        Math.abs(s.targetY - s.currentY) >= 0.01 ||
        Math.abs(s.targetScale - s.currentScale) >= 0.0005 ||
        Math.abs(s.targetGlareAlpha - s.currentGlareAlpha) >= 0.005
      ) {
        s.rafId = requestAnimationFrame(tick);
      } else {
        s.rafId = 0;
        s.lastTime = 0;
      }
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
        s.targetX = normX * -maxTilt * 0.75;
        s.targetY = normY * maxTilt * 0.75;
        s.targetScale = 1;
        s.targetGlareX = 50 + normY * 30;
        s.targetGlareY = 50 + normX * 30;
        s.targetGlareAlpha = Math.min(1, Math.hypot(normX, normY) * 0.7);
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
  }, [maxTilt, perspective, scale, glare, glareOpacity]);

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    stateRef.current.isHovering = true;
    stateRef.current.targetScale = scale;
    stateRef.current.targetGlareAlpha = 1;
    startLoopRef.current();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    const card = cardRef.current;
    if (!card) return;

    const rect = card.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    const normX = (px - 0.5) * 2;
    const normY = (py - 0.5) * 2;

    const s = stateRef.current;
    s.isHovering = true;
    s.targetX = normY * -maxTilt;
    s.targetY = normX * maxTilt;
    s.targetScale = scale;
    s.targetGlareX = px * 100;
    s.targetGlareY = py * 100;
    s.targetGlareAlpha = 1;

    startLoopRef.current();
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    const s = stateRef.current;
    s.isHovering = false;
    s.targetX = 0;
    s.targetY = 0;
    s.targetScale = 1;
    s.targetGlareAlpha = 0;
    startLoopRef.current();
  };

  return (
    <div
      ref={cardRef}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`tilt-card relative ${className}`}
      style={{
        transformStyle: "preserve-3d",
      }}
    >
      {glare && (
        <div
          ref={glareRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-none z-10"
        />
      )}
      {children}
    </div>
  );
}
