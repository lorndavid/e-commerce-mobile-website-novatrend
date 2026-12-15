import { Leaf } from 'lucide-react';

interface NovaBrandWordmarkProps {
  theme?: 'light' | 'dark';
  compact?: boolean;
  showTagline?: boolean;
}

export function NovaBrandWordmark({
  theme = 'light',
  compact = false,
  showTagline = true,
}: NovaBrandWordmarkProps) {
  const isDark = theme === 'dark';

  return (
    <span className="inline-flex items-center gap-2 select-none">
      <span
        className={`inline-flex items-center justify-center rounded-full ${
          compact ? 'h-6 w-6' : 'h-7 w-7'
        } ${
          isDark
            ? 'bg-white/12 text-[#8ED6B3]'
            : 'bg-[#F1F6F3] text-[#164A36]'
        }`}
      >
        <Leaf className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} strokeWidth={2.2} />
      </span>
      <span className="inline-flex items-baseline gap-1.5">
        <span
          className={`font-wordmark uppercase tracking-[0.06em] ${
            compact ? 'text-lg' : 'text-xl sm:text-[22px]'
          } ${isDark ? 'text-white' : 'text-[#171B18]'}`}
        >
          NOVATREND
        </span>
        {showTagline && (
          <span
            className={`hidden sm:inline-flex items-center border-l pl-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] ${
              isDark
                ? 'border-white/25 text-[#8ED6B3]'
                : 'border-[#D7DED8] text-[#2F7655]'
            }`}
          >
            SKIN
          </span>
        )}
      </span>
    </span>
  );
}
