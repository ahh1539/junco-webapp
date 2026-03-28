import { create } from "zustand";

// Module-scope singletons — created once, never recreated
let audioCtx: AudioContext | null = null;
let sourceNode: MediaElementAudioSourceNode | null = null;
let analyserNode: AnalyserNode | null = null;
const audioElement = new Audio();
audioElement.crossOrigin = "anonymous";

function getAudioEngine() {
  if (!audioCtx) {
    audioCtx = new AudioContext();
    analyserNode = audioCtx.createAnalyser();
    analyserNode.fftSize = 256;
    sourceNode = audioCtx.createMediaElementSource(audioElement);
    sourceNode.connect(analyserNode);
    analyserNode.connect(audioCtx.destination);
  }
  return { audioCtx, analyserNode: analyserNode!, audioElement };
}

export interface PlayerEpisode {
  id: string;
  title: string;
  episode_date: string;
  duration_seconds: number | null;
  status: string;
  audio_url: string | null;
}

interface PlayerState {
  currentEpisode: PlayerEpisode | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  analyserNode: AnalyserNode | null;
  playEpisode: (episode: PlayerEpisode) => Promise<void>;
  pause: () => void;
  resume: () => Promise<void>;
  seek: (time: number) => void;
  setVolume: (vol: number) => void;
  setCurrentTime: (t: number) => void;
  setDuration: (d: number) => void;
}

export const usePlayerStore = create<PlayerState>((set) => ({
  currentEpisode: null,
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  volume: 1,
  analyserNode: null,

  playEpisode: async (episode) => {
    if (!episode.audio_url) return;
    const { audioCtx, analyserNode: an, audioElement } = getAudioEngine();
    if (audioCtx.state === "suspended") await audioCtx.resume();
    const current = usePlayerStore.getState().currentEpisode;
    if (current?.id !== episode.id) {
      audioElement.src = episode.audio_url;
    }
    try {
      await audioElement.play();
    } catch (e) {
      console.error("Audio playback failed:", e);
      set({ isPlaying: false });
      return;
    }
    set({ currentEpisode: episode, isPlaying: true, analyserNode: an });
  },

  pause: () => {
    audioElement.pause();
    set({ isPlaying: false });
  },

  resume: async () => {
    const { audioCtx } = getAudioEngine();
    if (audioCtx.state === "suspended") await audioCtx.resume();
    try {
      await audioElement.play();
    } catch (e) {
      console.error("Audio playback failed:", e);
      return;
    }
    set({ isPlaying: true });
  },

  seek: (time) => {
    audioElement.currentTime = time;
    set({ currentTime: time });
  },

  setVolume: (vol) => {
    audioElement.volume = vol;
    set({ volume: vol });
  },

  setCurrentTime: (t) => set({ currentTime: t }),
  setDuration: (d) => set({ duration: d }),
}));

// Wire audio element events once at module scope
audioElement.addEventListener("timeupdate", () => {
  usePlayerStore.getState().setCurrentTime(audioElement.currentTime);
});
audioElement.addEventListener("loadedmetadata", () => {
  usePlayerStore.getState().setDuration(audioElement.duration);
});
audioElement.addEventListener("ended", () => {
  usePlayerStore.setState({ isPlaying: false });
});
audioElement.addEventListener("play", () => {
  usePlayerStore.setState({ isPlaying: true });
});
audioElement.addEventListener("pause", () => {
  usePlayerStore.setState({ isPlaying: false });
});
