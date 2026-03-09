import { useStore } from "../store/useStore";
import { BarChart2, Calendar, Clock, Activity, Timer } from "lucide-react";
import { motion } from "motion/react";

export function History() {
  const { history } = useStore();

  return (
    <div className="flex flex-col p-6 h-full space-y-6 overflow-y-auto">
      <div className="text-center space-y-2 mb-4">
        <h2 className="text-3xl font-bold tracking-tight text-green-500">
          Smart History
        </h2>
        <p className="text-gray-500 dark:text-gray-400 text-sm">
          Track your progress
        </p>
      </div>

      {history.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 text-gray-400 space-y-4">
          <BarChart2 size={48} strokeWidth={1.5} />
          <p>No history yet. Start tuning or recording!</p>
        </div>
      ) : (
        <div className="space-y-4">
          {history.map((entry, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className="bg-[var(--surface)] p-4 rounded-2xl border border-[var(--border)] shadow-sm flex items-center justify-between"
            >
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2 font-medium text-[var(--foreground)]">
                  <Activity size={16} className="text-[var(--primary)]" />
                  {entry.instrument} Session
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                  <span className="flex items-center gap-1">
                    <Calendar size={12} />
                    {new Date(entry.date).toLocaleDateString()}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock size={12} />
                    {new Date(entry.date).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <span className="flex items-center gap-1">
                    <Timer size={12} />
                    {Math.round(entry.duration)}s
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end">
                <div
                  className="text-2xl font-bold tracking-tighter"
                  style={{
                    color:
                      entry.score >= 90
                        ? "#22c55e"
                        : entry.score >= 70
                          ? "#eab308"
                          : "#ef4444",
                  }}
                >
                  {entry.score}%
                </div>
                <div className="text-[10px] uppercase tracking-wider text-gray-400 font-semibold">
                  Accuracy
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
