import { Sparkles } from 'lucide-react';

interface CoffeeSplashOverlayProps {
  intensity: number;
  label: string;
  onWipe: () => void;
}

export function CoffeeSplashOverlay({ intensity, label, onWipe }: CoffeeSplashOverlayProps) {
  if (intensity <= 0.03) return null;

  const opacity = Math.min(0.92, intensity * 0.94);

  return (
    <div className="fixed inset-0 z-25 pointer-events-none select-none overflow-hidden">
      {/* Procedural espresso splatter SVG across the visor perimeter */}
      <svg
        viewBox="0 0 1200 800"
        preserveAspectRatio="none"
        className="w-full h-full"
        style={{ opacity }}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="coffeeCore" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#4A2511" stopOpacity="0.86" />
            <stop offset="68%" stopColor="#633217" stopOpacity="0.72" />
            <stop offset="90%" stopColor="#321608" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#321608" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="coffeeDrip" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4E2712" stopOpacity="0.82" />
            <stop offset="85%" stopColor="#381A0A" stopOpacity="0.68" />
            <stop offset="100%" stopColor="#381A0A" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Main off-center visor splatter */}
        <circle cx="340" cy="240" r="145" fill="url(#coffeeCore)" />
        <circle cx="245" cy="185" r="78" fill="url(#coffeeCore)" />
        <circle cx="445" cy="305" r="88" fill="url(#coffeeCore)" />
        <circle cx="885" cy="215" r="118" fill="url(#coffeeCore)" />
        <circle cx="965" cy="305" r="64" fill="url(#coffeeCore)" />
        <circle cx="775" cy="155" r="56" fill="url(#coffeeCore)" />

        {/* Secondary scattered espresso droplets */}
        <circle cx="565" cy="175" r="34" fill="url(#coffeeCore)" />
        <circle cx="660" cy="465" r="46" fill="url(#coffeeCore)" />
        <circle cx="215" cy="430" r="42" fill="url(#coffeeCore)" />
        <circle cx="1020" cy="465" r="36" fill="url(#coffeeCore)" />
        <circle cx="490" cy="495" r="24" fill="url(#coffeeCore)" />

        {/* Downward gravity drips */}
        <rect x="315" y="295" width="22" height="235" rx="11" fill="url(#coffeeDrip)" />
        <rect x="432" y="345" width="16" height="190" rx="8" fill="url(#coffeeDrip)" />
        <rect x="875" y="260" width="20" height="245" rx="10" fill="url(#coffeeDrip)" />
        <rect x="955" y="325" width="12" height="165" rx="6" fill="url(#coffeeDrip)" />
        <rect x="235" y="220" width="14" height="150" rx="7" fill="url(#coffeeDrip)" />
      </svg>

      {/* One-click / key F wipe button */}
      {intensity > 0.14 && (
        <div className="fixed bottom-24 right-4 sm:right-6 pointer-events-auto">
          <button
            type="button"
            onClick={onWipe}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#141C24]/95 hover:bg-[#1F2A36] border-2 border-[#EAB308] text-[#F4F2EC] text-xs sm:text-sm font-display font-bold shadow-2xl cursor-pointer transition-transform active:scale-95"
          >
            <Sparkles className="w-4 h-4 text-[#EAB308]" />
            <span>{label}</span>
          </button>
        </div>
      )}
    </div>
  );
}
