import { NavLink } from "react-router-dom";
import { Guitar, Mic, BarChart2, Settings } from "lucide-react";
import { ViolinIcon } from "./ViolinIcon";
import { cn } from "../lib/utils";

const navItems = [
  { path: "/", icon: ViolinIcon, label: "Violin" },
  { path: "/other", icon: Guitar, label: "Others" },
  { path: "/recorder", icon: Mic, label: "Record" },
  { path: "/history", icon: BarChart2, label: "History" },
  { path: "/settings", icon: Settings, label: "Settings" },
];

export function BottomNav() {
  return (
    <nav className="absolute bottom-0 left-0 right-0 bg-[var(--surface)] border-t border-[var(--border)] px-2 py-2 flex justify-between items-center z-20 pb-safe">
      {navItems.map(({ path, icon: Icon, label }) => (
        <NavLink
          key={path}
          to={path}
          className={({ isActive }) =>
            cn(
              "flex flex-col items-center justify-center w-16 h-14 rounded-xl transition-all duration-200",
              isActive
                ? "text-[var(--primary)] bg-[var(--primary)]/10 scale-105"
                : "text-gray-500 hover:text-[var(--foreground)] hover:bg-gray-100 dark:hover:bg-gray-800",
            )
          }
        >
          <Icon size={24} strokeWidth={2.5} />
          <span className="text-[10px] font-medium mt-1">{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
