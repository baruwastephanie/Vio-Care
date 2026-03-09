import { Outlet } from "react-router-dom";
import { BottomNav } from "./BottomNav";
import { Onboarding } from "./Onboarding";
import { useStore } from "../store/useStore";
import { useEffect } from "react";
import { Logo } from "./Logo";

export function Layout() {
  const { theme, hasSeenOnboarding } = useStore();

  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [theme]);

  return (
    <div className="flex flex-col h-screen w-full max-w-md mx-auto bg-[var(--background)] text-[var(--foreground)] overflow-hidden relative shadow-2xl border-x-4 border-[var(--primary)]/30">
      {/* Header */}
      <header className="flex items-center justify-center p-4 border-b border-[var(--border)] bg-[var(--surface)] z-10">
        <div className="flex items-center gap-3">
          <Logo className="w-8 h-8" />
          <h1 className="text-5xl font-cursive font-bold tracking-wide pt-1">Vio-Care</h1>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto pb-20 relative">
        <Outlet />
      </main>

      {/* Bottom Navigation */}
      <BottomNav />

      {/* Onboarding Overlay */}
      {!hasSeenOnboarding && <Onboarding />}
    </div>
  );
}
