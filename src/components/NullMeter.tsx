import { motion } from "motion/react";
import { cn } from "../lib/utils";

interface NullMeterProps {
  cents: number;
  isActive: boolean;
}

export function NullMeter({ cents, isActive }: NullMeterProps) {
  const isPerfect = Math.abs(cents) <= 5;
  const isAlmost = Math.abs(cents) > 5 && Math.abs(cents) <= 15;
  const isOut = Math.abs(cents) > 15;

  let colorClass = "bg-gray-300 dark:bg-gray-700";
  if (isActive) {
    if (isPerfect)
      colorClass = "bg-green-500 shadow-[0_0_15px_rgba(34,197,94,0.5)]";
    else if (isAlmost)
      colorClass = "bg-yellow-500 shadow-[0_0_15px_rgba(234,179,8,0.5)]";
    else colorClass = "bg-red-500 shadow-[0_0_15px_rgba(239,68,68,0.5)]";
  }

  // Map cents (-50 to 50) to percentage (0 to 100)
  const percentage = Math.max(0, Math.min(100, ((cents + 50) / 100) * 100));

  return (
    <div className="w-full max-w-xs mx-auto flex flex-col items-center gap-6">
      <div className="relative w-full h-32 flex justify-center items-end overflow-hidden">
        {/* Arc Background */}
        <div className="absolute bottom-0 w-64 h-32 rounded-t-full border-t-[12px] border-l-[12px] border-r-[12px] border-gray-200 dark:border-gray-800" />

        {/* Tick Marks */}
        <div className="absolute bottom-0 w-64 h-32 rounded-t-full flex justify-center items-end">
          <div className="w-1 h-4 bg-gray-400 absolute bottom-0 left-0 -rotate-90 origin-bottom" />
          <div className="w-1 h-6 bg-[var(--primary)] absolute bottom-0 left-1/2 -translate-x-1/2" />
          <div className="w-1 h-4 bg-gray-400 absolute bottom-0 right-0 rotate-90 origin-bottom" />
        </div>

        {/* Needle */}
        <motion.div
          className="absolute bottom-0 w-1 h-28 origin-bottom rounded-full z-10"
          style={{
            backgroundColor: isActive
              ? isPerfect
                ? "#22c55e"
                : isAlmost
                  ? "#eab308"
                  : "#ef4444"
              : "#9ca3af",
          }}
          animate={{
            rotate: isActive ? `${(percentage - 50) * 1.8}deg` : "0deg",
          }}
          transition={{ type: "spring", stiffness: 100, damping: 15 }}
        >
          <div
            className="w-3 h-3 rounded-full absolute -top-1 -left-1"
            style={{ backgroundColor: "inherit" }}
          />
        </motion.div>

        {/* Center Pivot */}
        <div className="w-6 h-6 rounded-full bg-[var(--surface)] border-4 border-gray-300 dark:border-gray-700 absolute -bottom-3 z-20" />
      </div>

      <div className="flex items-center justify-between w-full px-4 font-mono text-sm text-gray-500">
        <span>-50</span>
        <span
          className={cn(
            "font-bold text-lg transition-colors",
            isActive
              ? isPerfect
                ? "text-green-500"
                : isAlmost
                  ? "text-yellow-500"
                  : "text-red-500"
              : "",
          )}
        >
          {isActive ? `${cents > 0 ? "+" : ""}${Math.round(cents)}` : "0"}¢
        </span>
        <span>+50</span>
      </div>

      <div className="flex justify-center gap-2 mt-2">
        <div
          className={cn(
            "w-3 h-3 rounded-full transition-colors",
            isActive && cents < -5
              ? "bg-red-500"
              : "bg-gray-200 dark:bg-gray-800",
          )}
        />
        <div
          className={cn(
            "w-3 h-3 rounded-full transition-colors",
            isActive && isPerfect
              ? "bg-green-500"
              : "bg-gray-200 dark:bg-gray-800",
          )}
        />
        <div
          className={cn(
            "w-3 h-3 rounded-full transition-colors",
            isActive && cents > 5
              ? "bg-red-500"
              : "bg-gray-200 dark:bg-gray-800",
          )}
        />
      </div>
    </div>
  );
}
