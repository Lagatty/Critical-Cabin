export function TitleLockup() {
  return (
    <div className="flex flex-col items-center gap-2">
      <svg
        width="64"
        height="64"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect x="4" y="4" width="56" height="56" rx="12" fill="#1F2A36" stroke="#E7E5DF" strokeWidth="3" />
        <circle cx="32" cy="32" r="15" stroke="#F26419" strokeWidth="5.5" />
        <line x1="32" y1="17" x2="32" y2="47" stroke="#F26419" strokeWidth="4" strokeLinecap="round" />
        <line x1="17" y1="32" x2="47" y2="32" stroke="#F26419" strokeWidth="4" strokeLinecap="round" />
        <circle cx="32" cy="32" r="6" fill="#E7E5DF" stroke="#1F2A36" strokeWidth="2.5" />
        <rect x="24" y="9" width="16" height="3.5" rx="1.75" fill="#EAB308" />
      </svg>
      <h1
        className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-[#F4F2EC] text-center"
        style={{ textWrap: 'balance', textShadow: '0 4px 20px rgba(10, 18, 28, 0.72)' }}
      >
        Cabina Crítica
      </h1>
    </div>
  );
}
