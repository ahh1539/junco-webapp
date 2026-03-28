import { useEffect, useRef, useCallback } from "react";
import { usePlayerStore } from "@/stores/playerStore";

const BAR_WIDTH = 4;
const BAR_GAP = 3;
const SEGMENT_HEIGHT = 4;
const SEGMENT_GAP = 2;

interface FrequencyVisualizerProps {
  analyserNode: AnalyserNode | null;
  className?: string;
}

export function FrequencyVisualizer({ analyserNode, className = "" }: FrequencyVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const timeRef = useRef(0);
  const freqBufferRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const reducedMotion = useRef(
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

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
      timeRef.current += 0.016; // ~60fps increment
    }
    const t = timeRef.current;

    // Read isPlaying from store (no subscription — just getState)
    const { isPlaying } = usePlayerStore.getState();

    // Get frequency data (or null if no analyser or not playing)
    let freqData: Uint8Array<ArrayBuffer> | null = null;
    if (analyserNode && isPlaying) {
      // Reuse buffer across frames to avoid per-frame GC allocations
      if (!freqBufferRef.current || freqBufferRef.current.length !== analyserNode.frequencyBinCount) {
        freqBufferRef.current = new Uint8Array(analyserNode.frequencyBinCount) as Uint8Array<ArrayBuffer>;
      }
      analyserNode.getByteFrequencyData(freqBufferRef.current);
      freqData = freqBufferRef.current;
    }

    for (let i = 0; i < barCount; i++) {
      const norm = i / barCount;
      let level: number;

      if (freqData) {
        // Map bar index to frequency bin — use lower half of bins (most musical content)
        const binIndex = Math.floor((i / barCount) * (freqData.length * 0.6));
        const binValue = freqData[binIndex] / 255; // normalize 0-255 → 0-1
        level = Math.max(0.015, binValue * 0.9);
      } else {
        // Fallback: same passive sin-wave as VUMeter (identical formula)
        const wave1 = Math.sin(norm * Math.PI * 2.8 + t * 0.9) * 0.32;
        const wave2 = Math.sin(norm * Math.PI * 4.5 + t * 0.55 + 1.8) * 0.22;
        const wave3 = Math.sin(norm * Math.PI * 1.3 + t * 1.4 + 4.0) * 0.14;
        const edgeFade = Math.pow(Math.sin(norm * Math.PI), 0.5);
        level = Math.max(0.015, (0.18 + wave1 + wave2 + wave3) * edgeFade);
        // Lower amplitude than VUMeter passive (0.18 base vs 0.42) — stays subtle in player bar
      }

      const barHeight = level * maxBarHeight;
      const segCount = Math.floor(barHeight / (SEGMENT_HEIGHT + SEGMENT_GAP));
      const x = startX + i * barPitch;

      for (let s = 0; s < segCount; s++) {
        const segNorm = s / Math.max(segCount, 1);
        const y = h - s * (SEGMENT_HEIGHT + SEGMENT_GAP);

        // Chromatic hue oscillation — identical formula to VUMeter
        const hueWave =
          Math.sin(norm * Math.PI * 3.2 + t * 1.1) * 50 +
          Math.sin(segNorm * Math.PI * 2 + t * 0.7) * 20;
        const hue = 250 + hueWave;

        const chromaBase = 0.01 + segNorm * 0.09;
        const chromaFlicker = Math.sin(norm * Math.PI * 7 + t * 2.3) * 0.03;
        const finalChroma = Math.max(0.005, chromaBase + chromaFlicker);

        const lightness = 0.5 + segNorm * 0.32;
        const alpha = Math.min(1, 0.18 + segNorm * 0.35);

        ctx.fillStyle = `oklch(${lightness} ${finalChroma} ${hue} / ${alpha})`;
        ctx.beginPath();
        ctx.roundRect(x, y, BAR_WIDTH, SEGMENT_HEIGHT, 1);
        ctx.fill();
      }
    }

    if (!reducedMotion.current) {
      animRef.current = requestAnimationFrame(draw);
    }
  }, [analyserNode]); // analyserNode in deps so draw updates when it changes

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
      aria-label="Frequency visualizer"
    />
  );
}
