import { cn } from '../lib/utils';

export function ViolinIcon({ size = 24, strokeWidth = 2, className }: { size?: number, strokeWidth?: number, className?: string }) {
  return (
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth={strokeWidth} 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <path d="M12 2v20" />
      <path d="M12 22c-3.5 0-6-2-6-5.5 0-2.5 2-4 2-6.5S6 6 6 3.5C6 2 7.5 2 7.5 2" />
      <path d="M12 22c3.5 0 6-2 6-5.5 0-2.5-2-4-2-6.5S18 6 18 3.5C18 2 16.5 2 16.5 2" />
      <path d="M10 10.5c-.5.5-1 1.5-1 2.5s.5 2 1 2.5" />
      <path d="M14 10.5c.5.5 1 1.5 1 2.5s-.5 2-1 2.5" />
    </svg>
  );
}
