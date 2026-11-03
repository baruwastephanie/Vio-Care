import { motion } from "motion/react";
import { cn } from "../lib/utils";

interface NullMeterProps {
  cents: number;
  isActive: boolean;
  tuningStatus?: "flat" | "in-tune" | "sharp" | "listening" | "idle";
}

function getIndicatorColor(cents: number, isActive: boolean): string {
  if (!isActive) return "#9ca3af"; // muted gray when idle/listening without pitch

  // Exact green when tuned within ±1 cent, green within tolerance ±5 cents
  if (Math.abs(cents) <= 1.0) {
    return "#22c55e"; // vibrant emerald green at zero point
  }
  if (Math.abs(cents) <= 5.0) {
    return "#4ade80"; // soft green within tolerance
  }

  // Flat side (negative cents):
  // Smooth gradient from Red (-50 cents) -> Orange (-30) -> Yellow (-15) -> Light Green (-5)
  if (cents < -5) {
    const t = Math.max(0, Math.min(1, (cents + 50) / 45)); // 0 at -50 cents, 1 at -5 cents
    const hue = t * 85; // 0 (Red) -> 85 (Yellow-Green)
    return `hsl(${hue}, 92%, 50%)`;
  }

  // Sharp side (positive cents):
  // Orange transitioning to Red-Orange as it gets further sharp
  if (cents > 5) {
    const t = Math.max(0, Math.min(1, (cents - 5) / 45)); // 0 at +5 cents, 1 at +50 cents
    const hue = 40 - t * 30; // 40 (Warm Orange) -> 10 (Deep Orange-Red)
    return `hsl(${hue}, 95%, 50%)`;
  }

  return "#22c55e";
}

export function NullMeter({ cents, isActive, tuningStatus }: NullMeterProps) {
  const indicatorColor = getIndicatorColor(cents, isActive);

  // Clamp cents between -50 and 50 for needle rotation
  const clampedCents = Math.max(-50, Math.min(50, cents));

  // Needle rotation:
  // -50 cents (flat) -> -90deg (rotates to the left towards -50 label)
  // 0 cents (in tune) -> 0deg (straight up at the center zero mark)
  // +50 cents (sharp) -> +90deg (rotates to the right towards +50 label)
  const rotateAngle = clampedCents * 1.8;

  const isFlat = isActive && cents < -5;
  const isInTune = isActive && Math.abs(cents) <= 5;
  const isSharp = isActive && cents > 5;

  return (
    <div className="w-full max-w-xs mx-auto flex flex-col items-center gap-2">
      <div className="relative w-full h-32 flex justify-center items-end overflow-hidden">
        {/* Arc Background */}
        <div className="absolute bottom-0 w-64 h-32 rounded-t-full border-t-[12px] border-l-[12px] border-r-[12px] border-gray-200 dark:border-gray-800" />

        {/* In-Tune Target Zone Arc Highlight in Center */}
        <div className="absolute bottom-0 w-64 h-32 rounded-t-full flex justify-center items-start overflow-hidden pointer-events-none">
          <div className="w-8 h-3 bg-green-500/20 border-t-2 border-green-500 rounded-t-sm" />
        </div>

        {/* Tick Marks: Left (-50), Center (0), Right (+50) */}
        <div className="absolute bottom-0 w-64 h-32 rounded-t-full flex justify-center items-end pointer-events-none">
          <div className="w-1 h-4 bg-gray-400 absolute bottom-0 left-0 -rotate-90 origin-bottom" />
          <div className="w-1.5 h-6 bg-green-500 absolute bottom-0 left-1/2 -translate-x-1/2 z-10" />
          <div className="w-1 h-4 bg-gray-400 absolute bottom-0 right-0 rotate-90 origin-bottom" />
        </div>

        {/* Needle with responsive spring movement */}
        <motion.div
          className="absolute bottom-0 w-1.5 h-28 origin-bottom rounded-full z-10"
          style={{ backgroundColor: indicatorColor }}
          animate={{
            rotate: isActive ? `${rotateAngle}deg` : "0deg",
          }}
          transition={{
            type: "spring",
            stiffness: 90,
            damping: 18,
            mass: 0.8,
          }}
        >
          <div
            className="w-3.5 h-3.5 rounded-full absolute -top-1.5 -left-1 shadow-md"
            style={{ backgroundColor: "inherit" }}
          />
        </motion.div>

        {/* Center Pivot */}
        <div className="w-6 h-6 rounded-full bg-[var(--surface)] border-4 border-gray-300 dark:border-gray-700 absolute -bottom-3 z-20 shadow-sm" />
      </div>

      {/* Scale Labels: -50 on left, 0 in center, +50 on right */}
      <div className="flex items-center justify-between w-full px-4 font-mono text-sm text-gray-500">
        <span className="font-semibold text-xs text-blue-500/80 dark:text-blue-400/80">-50♭</span>
        <div className="flex flex-col items-center">
          <span
            className="font-bold text-lg transition-colors tracking-tight"
            style={{ color: isActive ? indicatorColor : undefined }}
          >
            {isActive
              ? `${Math.abs(cents) <= 0.5 ? "0" : cents > 0 ? "+" : ""}${Math.round(cents)}¢`
              : "0¢"}
          </span>
        </div>
        <span className="font-semibold text-xs text-orange-500/80 dark:text-orange-400/80">+50♯</span>
      </div>

      {/* 3 Status Indicator Dots */}
      <div className="flex items-center justify-center gap-3 mt-1">
        <div
          className={cn(
            "w-3 h-3 rounded-full transition-all duration-200",
            isFlat ? "scale-125 shadow-[0_0_10px_rgba(59,130,246,0.6)]" : "bg-gray-200 dark:bg-gray-800"
          )}
          style={{ backgroundColor: isFlat ? indicatorColor : undefined }}
          title="Flat"
        />
        <div
          className={cn(
            "w-3.5 h-3.5 rounded-full transition-all duration-200",
            isInTune
              ? "scale-125 bg-green-500 shadow-[0_0_12px_rgba(34,197,94,0.8)]"
              : "bg-gray-200 dark:bg-gray-800"
          )}
          title="In Tune"
        />
        <div
          className={cn(
            "w-3 h-3 rounded-full transition-all duration-200",
            isSharp ? "scale-125 shadow-[0_0_10px_rgba(249,115,22,0.6)]" : "bg-gray-200 dark:bg-gray-800"
          )}
          style={{ backgroundColor: isSharp ? indicatorColor : undefined }}
          title="Sharp"
        />
      </div>

      {/* Tuning Status Badge */}
      <div className="mt-1">
        {isActive ? (
          <span
            className={cn(
              "px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider transition-all inline-block",
              isInTune
                ? "bg-green-100 text-green-700 dark:bg-green-950/60 dark:text-green-300 border border-green-500/30"
                : isFlat
                ? "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-500/30"
                : "bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300 border border-orange-500/30"
            )}
          >
            {isInTune ? "In Tune" : isFlat ? "Flat" : "Sharp"}
          </span>
        ) : (
          <span className="px-3 py-1 rounded-full text-xs font-medium text-gray-400 bg-gray-100 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-800">
            {tuningStatus === "listening" ? "Listening..." : "Tuner Ready"}
          </span>
        )}
      </div>
    </div>
  );
}
