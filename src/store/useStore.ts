import { create } from "zustand";
import { persist } from "zustand/middleware";

interface AppState {
  theme: "light" | "dark";
  setTheme: (theme: "light" | "dark") => void;
  hasSeenOnboarding: boolean;
  setHasSeenOnboarding: (seen: boolean) => void;
  noiseCancellation: boolean;
  setNoiseCancellation: (enabled: boolean) => void;
  history: {
    date: string;
    instrument: string;
    duration: number;
    score: number;
  }[];
  addHistory: (entry: {
    date: string;
    instrument: string;
    duration: number;
    score: number;
  }) => void;
}

export const useStore = create<AppState>()(
  persist(
    (set) => ({
      theme: "dark",
      setTheme: (theme) => set({ theme }),
      hasSeenOnboarding: false,
      setHasSeenOnboarding: (seen) => set({ hasSeenOnboarding: seen }),
      noiseCancellation: true,
      setNoiseCancellation: (enabled) => set({ noiseCancellation: enabled }),
      history: [],
      addHistory: (entry) =>
        set((state) => ({ history: [entry, ...state.history].slice(0, 50) })),
    }),
    {
      name: "viocare-storage",
    },
  ),
);
