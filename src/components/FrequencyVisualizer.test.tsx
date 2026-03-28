import { describe, it, expect, vi, beforeAll } from "vitest";
import { render } from "@testing-library/react";
import { FrequencyVisualizer } from "./FrequencyVisualizer";

// Mock usePlayerStore
vi.mock("@/stores/playerStore", () => ({
  usePlayerStore: Object.assign(
    vi.fn((selector: (state: { isPlaying: boolean }) => unknown) =>
      selector({ isPlaying: false })
    ),
    {
      getState: vi.fn(() => ({ isPlaying: false })),
    }
  ),
}));

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    roundRect: vi.fn(),
    setTransform: vi.fn(),
    closePath: vi.fn(),
  }) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  vi.stubGlobal("requestAnimationFrame", vi.fn());
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  // jsdom doesn't implement matchMedia
  vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

describe("FrequencyVisualizer", () => {
  it("renders a canvas element", () => {
    const { container } = render(<FrequencyVisualizer analyserNode={null} />);
    const canvas = container.querySelector("canvas");
    expect(canvas).not.toBeNull();
  });

  it("canvas has role=img and aria-label", () => {
    const { container } = render(<FrequencyVisualizer analyserNode={null} />);
    const canvas = container.querySelector("canvas");
    expect(canvas?.getAttribute("role")).toBe("img");
    expect(canvas?.getAttribute("aria-label")).toBe("Frequency visualizer");
  });

  it("renders without throwing when analyserNode is null", () => {
    expect(() => render(<FrequencyVisualizer analyserNode={null} />)).not.toThrow();
  });

  it("renders without throwing when analyserNode is provided", () => {
    const mockAnalyserNode = {
      frequencyBinCount: 128,
      getByteFrequencyData: vi.fn(),
    } as unknown as AnalyserNode;
    expect(() => render(<FrequencyVisualizer analyserNode={mockAnalyserNode} />)).not.toThrow();
  });
});
