import { useEffect, useRef, useCallback } from "react";
import { usePlayerStore } from "@/stores/playerStore";

export function PixelRecord({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const timeRef = useRef(0);
  const rotationRef = useRef(0);
  const velocityRef = useRef(0);
  const lastTimestampRef = useRef<number | null>(null);
  const reducedMotion = useRef(
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  const draw = useCallback((timestamp: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // 1. CANVAS SETUP — identical to VUMeter DPR scaling pattern
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    ctx.clearRect(0, 0, w, h);

    // 2. DELTA TIME
    const deltaTime =
      lastTimestampRef.current !== null
        ? Math.min((timestamp - lastTimestampRef.current) / 1000, 0.05)
        : 0;
    lastTimestampRef.current = timestamp;

    // 3. READ PLAYER STATE — getState() not hook (avoids React re-render)
    const { isPlaying, currentTime, duration } = usePlayerStore.getState();

    // 4. TIME ACCUMULATOR for hue oscillation
    if (!reducedMotion.current) {
      timeRef.current += deltaTime;
    }
    const t = timeRef.current;

    // 5. SPIN VELOCITY RAMP — 33 RPM = 3.456 rad/s (frozen when reduced motion)
    const TARGET_VELOCITY = 3.456;
    const targetVelocity = (!reducedMotion.current && isPlaying) ? TARGET_VELOCITY : 0;
    // ramp up coefficient 0.06 (~300ms); ramp down coefficient 0.03 (~500ms)
    velocityRef.current +=
      (targetVelocity - velocityRef.current) * (isPlaying ? 0.06 : 0.03);
    rotationRef.current += velocityRef.current * deltaTime;
    const rotation = rotationRef.current;

    // 6. GEOMETRY CONSTANTS
    const cx = w / 2;
    const cy = h / 2;
    const maxRadius = Math.min(w, h) * 0.46;
    const innerRadius = maxRadius * 0.15; // spindle + label area
    const ringCount = 12;
    const ringSpacing = (maxRadius - innerRadius) / ringCount;
    const ringWidth = ringSpacing * 0.65; // 35% gap between rings
    const segmentsPerRing = 36; // 10° each
    const segmentAngle = (2 * Math.PI) / segmentsPerRing;
    const gapFraction = 0.15; // 15% gap between arc segments

    // 7. DRAW CONCENTRIC RINGS
    for (let r = 0; r < ringCount; r++) {
      const radius = innerRadius + r * ringSpacing + ringSpacing * 0.5;
      const ringNorm = r / (ringCount - 1); // 0 (inner) → 1 (outer)

      // Chromatic hue oscillation: sin(t) cycles cyan↔purple (hue 220↔290)
      const hueOscillation = Math.sin(t * 0.8 + r * 0.4) * 35;
      const hue = 255 + hueOscillation; // center 255, swings ±35 → 220–290 range

      // Outer rings slightly brighter, inner rings more muted
      const lightness = 0.45 + ringNorm * 0.2;
      const chroma = 0.04 + ringNorm * 0.05;

      for (let s = 0; s < segmentsPerRing; s++) {
        const segStart = rotation + s * segmentAngle;
        const segEnd = segStart + segmentAngle * (1 - gapFraction);

        ctx.beginPath();
        // Outer arc (forward)
        ctx.arc(cx, cy, radius, segStart, segEnd);
        // Inner arc (backward) to close the shape
        ctx.arc(cx, cy, radius - ringWidth, segEnd, segStart, true);
        ctx.closePath();

        // Slight per-segment alpha variation for texture
        const alpha = 0.5 + Math.sin(s * 0.5 + t * 1.2 + r) * 0.15;
        ctx.fillStyle = `oklch(${lightness} ${chroma} ${hue} / ${Math.max(0.2, alpha)})`;
        ctx.fill();
      }
    }

    // 8. DRAW LABEL AREA — slightly lighter inner disc
    const labelRadius = innerRadius * 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, labelRadius, 0, Math.PI * 2);
    ctx.fillStyle = "oklch(0.18 0.02 260)";
    ctx.fill();

    // 9. DRAW SPINDLE CENTER — near-white dot
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fillStyle = "oklch(0.85 0.01 260)";
    ctx.fill();

    // 10. DRAW TONEARM
    const trackProgress = duration > 0 ? Math.min(currentTime / duration, 1) : 0;
    // Arm pivot: upper right, relative to record geometry (always inside canvas)
    const pivotX = cx + maxRadius * 0.65;
    const pivotY = cy - maxRadius * 0.85;
    // Arm sweeps from ~1.40 rad (stylus near outer ring) to ~2.10 rad (near center)
    // These angles point down-left from the pivot toward the record
    const armAngle = 1.40 + (2.10 - 1.40) * trackProgress;

    // Arm length from pivot to stylus tip
    const armLength = maxRadius * 0.9;

    // Arm end point (stylus position)
    const armEndX = pivotX + Math.cos(armAngle) * armLength;
    const armEndY = pivotY + Math.sin(armAngle) * armLength;

    // Draw arm as a 3px wide line — square caps for pixel-art look
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(armEndX, armEndY);
    ctx.strokeStyle = "oklch(0.65 0.05 260)";
    ctx.lineWidth = 3;
    ctx.lineCap = "square"; // pixel-art square caps
    ctx.stroke();

    // Pivot dot
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 5, 0, Math.PI * 2);
    ctx.fillStyle = "oklch(0.65 0.05 260)";
    ctx.fill();

    // 11. SCHEDULE NEXT FRAME (skip loop for reduced-motion — static first frame is enough)
    if (!reducedMotion.current) {
      animRef.current = requestAnimationFrame(draw);
    }
  }, []);

  useEffect(() => {
    animRef.current = requestAnimationFrame(draw);

    const handleVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(animRef.current);
      } else if (!reducedMotion.current) {
        animRef.current = requestAnimationFrame(draw);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelAnimationFrame(animRef.current);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [draw]);

  return (
    <canvas
      ref={canvasRef}
      className={`block ${className}`}
      role="img"
      aria-label="Record player"
    />
  );
}
