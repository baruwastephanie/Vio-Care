import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Logo } from './Logo';

export function Splash() {
  const fullText = "Tune your violin with ease and clarity...";
  const [displayedText, setDisplayedText] = useState("");

  useEffect(() => {
    let i = 0;
    const totalDuration = 6500; // Finish typing slightly before 7s
    const intervalTime = totalDuration / fullText.length;
    
    const interval = setInterval(() => {
      setDisplayedText(fullText.substring(0, i + 1));
      i++;
      if (i >= fullText.length) {
        clearInterval(interval);
      }
    }, intervalTime);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center h-screen w-full max-w-md mx-auto bg-[var(--background)] text-[var(--foreground)] relative overflow-hidden shadow-2xl border-x-4 border-[var(--primary)]/30">
      <div className="absolute inset-0 z-0">
        <img 
          src="https://images.unsplash.com/photo-1612225330812-01a9c6b355ec?auto=format&fit=crop&w=800&q=80" 
          alt="Violin" 
          className="w-full h-full object-cover opacity-20 dark:opacity-10"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[var(--background)]/80 via-transparent to-[var(--background)]" />
      </div>
      
      <div className="z-10 flex flex-col items-center p-8 text-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 1, ease: "easeOut" }}
          className="mb-6"
        >
          <Logo className="w-24 h-24 drop-shadow-lg" />
        </motion.div>
        
        <motion.h1 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 1, delay: 0.5 }}
          className="text-7xl font-cursive font-bold text-[var(--foreground)] mb-12 tracking-wide"
        >
          Vio-Care
        </motion.h1>

        <div className="h-20 flex items-center justify-center px-4">
          <p className="text-xl font-medium text-gray-700 dark:text-gray-200 italic leading-relaxed">
            {displayedText}
          </p>
        </div>
      </div>
    </div>
  );
}
