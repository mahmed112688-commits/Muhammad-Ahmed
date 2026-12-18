interface TitleLogoProps {
  compact?: boolean;
  className?: string;
}

export function TitleLogo({ compact = false, className = '' }: TitleLogoProps) {
  return (
    <svg
      viewBox="0 0 460 118"
      className={compact ? `w-56 sm:w-64 h-auto ${className}` : `w-72 sm:w-96 md:w-[430px] h-auto ${className}`}
      role="img"
      aria-label="Turbo Racing 3D"
    >
      <defs>
        <linearGradient id="tr-turbo-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#f1f5f9" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
        <linearGradient id="tr-accent-grad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ef4444" />
          <stop offset="55%" stopColor="#f97316" />
          <stop offset="100%" stopColor="#facc15" />
        </linearGradient>
        <linearGradient id="tr-3d-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>

      {/* Dark backing plate for crisp contrast over sunlit sky */}
      <polygon
        points="22,8 448,8 426,110 0,110"
        fill="rgba(10, 15, 26, 0.82)"
        stroke="rgba(255, 255, 255, 0.14)"
        strokeWidth="2"
      />
      {/* Left triple racing chevrons */}
      <polygon points="18,22 36,22 22,96 4,96" fill="#ef4444" />
      <polygon points="42,22 52,22 38,96 28,96" fill="#f97316" />
      <polygon points="58,22 64,22 50,96 44,96" fill="#facc15" />

      {/* Main wordmark */}
      <text
        x="76"
        y="66"
        fill="url(#tr-turbo-grad)"
        fontFamily="'Chakra Petch', 'Segoe UI', system-ui, sans-serif"
        fontWeight="700"
        fontStyle="italic"
        fontSize="58"
        letterSpacing="3"
      >
        TURBO
      </text>

      {/* Secondary line */}
      <text
        x="74"
        y="99"
        fill="#f8fafc"
        fontFamily="'Chakra Petch', 'Segoe UI', system-ui, sans-serif"
        fontWeight="700"
        fontStyle="italic"
        fontSize="30"
        letterSpacing="9"
      >
        RACING
      </text>

      {/* Divider stripe */}
      <polygon points="74,72 342,72 338,76 70,76" fill="url(#tr-accent-grad)" />

      {/* 3D angled badge */}
      <polygon points="354,18 434,18 416,100 336,100" fill="url(#tr-accent-grad)" />
      <polygon points="360,24 426,24 411,94 345,94" fill="#0f172a" />
      <text
        x="384"
        y="74"
        textAnchor="middle"
        fill="url(#tr-3d-grad)"
        fontFamily="'Chakra Petch', 'Segoe UI', system-ui, sans-serif"
        fontWeight="700"
        fontStyle="italic"
        fontSize="44"
      >
        3D
      </text>
    </svg>
  );
}

export function CoinIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#facc15" stroke="#b45309" strokeWidth="2" />
      <circle cx="12" cy="12" r="6.8" fill="none" stroke="#fef08a" strokeWidth="1.5" />
      <polygon points="12,7 14.2,12 12,17 9.8,12" fill="#b45309" />
    </svg>
  );
}
