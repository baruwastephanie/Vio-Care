import { useStore } from "../store/useStore";
import {
  Moon,
  Sun,
  VolumeX,
  Volume2,
  Info,
  Shield,
  RefreshCw,
} from "lucide-react";

export function Settings() {
  const {
    theme,
    setTheme,
    noiseCancellation,
    setNoiseCancellation,
    setHasSeenOnboarding,
    history,
  } = useStore();

  const handleResetOnboarding = () => {
    setHasSeenOnboarding(false);
  };

  return (
    <div className="flex flex-col p-6 h-full space-y-8 overflow-y-auto">
      <div className="text-center space-y-2 mb-4">
        <h2 className="text-3xl font-bold tracking-tight text-gray-500 dark:text-gray-400">
          Settings
        </h2>
        <p className="text-gray-500 dark:text-gray-400 text-sm">
          Preferences & Info
        </p>
      </div>

      <div className="space-y-6">
        {/* Appearance */}
        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
            Appearance
          </h3>
          <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] divide-y divide-[var(--border)] overflow-hidden">
            <div className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                {theme === "dark" ? (
                  <Moon size={20} className="text-blue-400" />
                ) : (
                  <Sun size={20} className="text-orange-400" />
                )}
                <span className="font-medium">Dark Mode</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={theme === "dark"}
                  onChange={() => setTheme(theme === "dark" ? "light" : "dark")}
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-[var(--primary)]"></div>
              </label>
            </div>
          </div>
        </div>

        {/* Audio */}
        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
            Audio Processing
          </h3>
          <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] divide-y divide-[var(--border)] overflow-hidden">
            <div className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                {noiseCancellation ? (
                  <VolumeX size={20} className="text-green-500" />
                ) : (
                  <Volume2 size={20} className="text-gray-400" />
                )}
                <div className="flex flex-col">
                  <span className="font-medium">Noise Cancellation</span>
                  <span className="text-xs text-gray-500">
                    Filter background noise during tuning
                  </span>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={noiseCancellation}
                  onChange={() => setNoiseCancellation(!noiseCancellation)}
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-[var(--primary)]"></div>
              </label>
            </div>
          </div>
        </div>

        {/* App Info */}
        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
            Application
          </h3>
          <div className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] divide-y divide-[var(--border)] overflow-hidden">
            <button
              onClick={handleResetOnboarding}
              className="w-full flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <RefreshCw size={20} className="text-[var(--primary)]" />
                <span className="font-medium">Show Tutorial</span>
              </div>
            </button>
            <div className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <Shield size={20} className="text-gray-500" />
                <span className="font-medium">Privacy Policy</span>
              </div>
            </div>
            <div className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <Info size={20} className="text-gray-500" />
                <span className="font-medium">Version</span>
              </div>
              <span className="text-sm text-gray-500">1.0.0</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
