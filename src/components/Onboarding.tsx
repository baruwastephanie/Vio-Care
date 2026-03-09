import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useStore } from "../store/useStore";
import {
  Music,
  Guitar,
  Mic,
  BarChart2,
  Settings,
  ChevronRight,
  Check,
} from "lucide-react";

const steps = [
  {
    title: "Welcome to Vio-Care",
    description:
      "Your professional tuning companion for violin and other string instruments.",
    icon: Music,
    color: "text-blue-500",
  },
  {
    title: "Violin Tuner",
    description:
      "Automatic string detection with a precise null meter. Green means perfect, yellow is close, red is out of tune.",
    icon: Music,
    color: "text-blue-500",
  },
  {
    title: "Other Instruments",
    description:
      "Tune Viola, Cello, Double Bass, and Guitar with manual string selection.",
    icon: Guitar,
    color: "text-orange-500",
  },
  {
    title: "Recorder & Metronome",
    description:
      "Record your playing, visualize your pitch stability, and practice with a built-in metronome.",
    icon: Mic,
    color: "text-red-500",
  },
  {
    title: "Smart History",
    description: "Track your tuning accuracy and recording progress over time.",
    icon: BarChart2,
    color: "text-green-500",
  },
  {
    title: "Settings",
    description: "Customize noise cancellation, theme, and other preferences.",
    icon: Settings,
    color: "text-gray-500",
  },
];

export function Onboarding() {
  const [currentStep, setCurrentStep] = useState(0);
  const { setHasSeenOnboarding } = useStore();

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep((prev) => prev + 1);
    } else {
      setHasSeenOnboarding(true);
    }
  };

  const StepIcon = steps[currentStep].icon;

  return (
    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <AnimatePresence mode="wait">
        <motion.div
          key={currentStep}
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.95 }}
          transition={{ duration: 0.3 }}
          className="bg-[var(--surface)] w-full max-w-sm rounded-3xl p-6 shadow-2xl flex flex-col items-center text-center"
        >
          <div
            className={`w-20 h-20 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center mb-6 ${steps[currentStep].color}`}
          >
            <StepIcon size={40} strokeWidth={2} />
          </div>

          <h2 className="text-2xl font-bold mb-3">
            {steps[currentStep].title}
          </h2>
          <p className="text-gray-500 dark:text-gray-400 mb-8 leading-relaxed">
            {steps[currentStep].description}
          </p>

          <div className="flex items-center justify-between w-full">
            <div className="flex gap-1.5">
              {steps.map((_, i) => (
                <div
                  key={i}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    i === currentStep
                      ? "w-6 bg-[var(--primary)]"
                      : "w-2 bg-gray-200 dark:bg-gray-700"
                  }`}
                />
              ))}
            </div>

            <button
              onClick={handleNext}
              className="flex items-center gap-2 bg-[var(--primary)] text-white px-5 py-2.5 rounded-full font-medium hover:bg-blue-600 transition-colors"
            >
              {currentStep === steps.length - 1 ? (
                <>
                  Get Started <Check size={18} />
                </>
              ) : (
                <>
                  Next <ChevronRight size={18} />
                </>
              )}
            </button>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
