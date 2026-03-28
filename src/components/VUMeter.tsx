import { useEffect, useRef, useCallback, forwardRef, useImperativeHandle } from "react";

const BAR_WIDTH = 5;
const BAR_GAP = 4;
const SEGMENT_HEIGHT = 5;
const SEGMENT_GAP = 3;

export interface VUMeterHandle {
  surge: () => void;
}

export const VUMeter = forwardRef<VUMeterHandle, { className?: string }>(
  function VUMeter({ className = "" }, ref) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const animRef = useRef<number>(0);
    const timeRef = useRef(0);
    const surgeRef = useRef(0);
    const surgeTargetRef = useRef(0);
    const reducedMotion = useRef(
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );

    useImperativeHandle(ref, () => ({
      surge() {
        surgeTargetRef.current = 1;
      },
    }));

    const draw = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;

      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      ctx.clearRect(0, 0, w, h);

      const barPitch = BAR_WIDTH + BAR_GAP;
      const barCount = Math.floor(w / barPitch);
      const totalWidth = barCount * barPitch - BAR_GAP;
      const startX = (w - totalWidth) / 2;
      const maxBarHeight = h * 0.9;

      if (!reducedMotion.current) {
        timeRef.current += 0.01;
      }
      const t = timeRef.current;

      // Smooth surge: ramp up toward target, then decay
      const current = surgeRef.current;
      const target = surgeTargetRef.current;
      if (current < target) {
        surgeRef.current = Math.min(target, current + 0.04); // ~400ms ramp up
      } else {
        surgeTargetRef.current = 0;
        surgeRef.current = Math.max(0, current - 0.007); // ~2.4s decay
      }
      const surge = surgeRef.current;
      const surgeMultiplier = 1 + surge * 0.8; // peak 1.8x, not 3.5x

      for (let i = 0; i < barCount; i++) {
        const norm = i / barCount;

        const wave1 = Math.sin(norm * Math.PI * 2.8 + t * 0.9) * 0.32;
        const wave2 = Math.sin(norm * Math.PI * 4.5 + t * 0.55 + 1.8) * 0.22;
        const wave3 = Math.sin(norm * Math.PI * 1.3 + t * 1.4 + 4.0) * 0.14;
        const wave4 = Math.sin(norm * Math.PI * 7.0 + t * 0.3 + 0.5) * 0.08;

        // Strong center, soft edges
        const edgeFade = Math.pow(Math.sin(norm * Math.PI), 0.5);
        const level = Math.max(0.015, (0.42 + wave1 + wave2 + wave3 + wave4) * edgeFade);

        const barHeight = level * maxBarHeight * surgeMultiplier;
        const segCount = Math.floor(barHeight / (SEGMENT_HEIGHT + SEGMENT_GAP));
        const x = startX + i * barPitch;

        for (let s = 0; s < segCount; s++) {
          const segNorm = s / Math.max(segCount, 1);
          const y = h - s * (SEGMENT_HEIGHT + SEGMENT_GAP);

          // Chromatic aberration palette — cycles between cyan and purple
          // matching the ASCIIText shader's RGB channel-split look
          const hueWave = Math.sin(norm * Math.PI * 3.2 + t * 1.1) * 50
                        + Math.sin(segNorm * Math.PI * 2 + t * 0.7) * 20;
          const hue = 250 + hueWave; // oscillates ~200 (cyan) to ~300 (purple)

          // Chroma: low on bottom segments (white-ish), saturated on top
          const chromaBase = 0.01 + segNorm * 0.09;
          const chromaFlicker = Math.sin(norm * Math.PI * 7 + t * 2.3) * 0.03;
          const finalChroma = Math.max(0.005, chromaBase + chromaFlicker + surge * 0.02);

          const surgeGlow = surge * segNorm * 0.15;
          const lightness = 0.5 + segNorm * 0.32 + surgeGlow * 0.1;
          const alpha = Math.min(1, 0.18 + segNorm * 0.35 + surgeGlow);

          ctx.fillStyle = `oklch(${lightness} ${finalChroma} ${hue} / ${alpha})`;
          ctx.beginPath();
          ctx.roundRect(x, y, BAR_WIDTH, SEGMENT_HEIGHT, 1);
          ctx.fill();
        }
      }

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
        className={`w-full h-full ${className}`}
        role="img"
        aria-label="Audio visualizer"
      />
    );
  }
);
