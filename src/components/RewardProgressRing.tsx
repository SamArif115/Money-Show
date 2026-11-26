import { Check, Coins } from 'lucide-react';
import { useId } from 'react';
import { formatRupiah } from '../utils/format';

interface RewardProgressRingProps {
  progress: number; // 0 to 100
  rewardAmountIdr: number;
  isClaimed: boolean;
  isPaused: boolean;
  showCoinBurst: boolean;
}

export function RewardProgressRing({
  progress,
  rewardAmountIdr,
  isClaimed,
  isPaused,
  showCoinBurst,
}: RewardProgressRingProps) {
  const gradientId = useId();
  const size = 58;
  const strokeWidth = 4;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, isClaimed ? 100 : progress));
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex flex-col items-end select-none">
      {showCoinBurst && (
        <div
          aria-live="polite"
          className="pointer-events-none absolute -bottom-10 right-0 flex items-center gap-1.5 rounded-xl bg-[#0B0C10]/95 border border-[#22FF88]/50 px-3 py-1.5 shadow-lg shadow-[#22FF88]/15 animate-coin-float whitespace-nowrap z-30"
        >
          <Coins size={15} className="text-[#F5C451]" />
          <span className="font-mono text-xs font-bold text-[#22FF88] tabular-nums">
            +{formatRupiah(rewardAmountIdr)}
          </span>
        </div>
      )}

      <div className="flex flex-col items-center gap-1">
        <div
          className="relative flex items-center justify-center rounded-full bg-black/60 backdrop-blur-md shadow-lg"
          style={{ width: size, height: size }}
          title={
            isClaimed
              ? 'Hadiah video ini sudah diklaim'
              : `Tonton penuh untuk klaim ${formatRupiah(rewardAmountIdr)}`
          }
        >
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="-rotate-90"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F5C451" />
                <stop offset="100%" stopColor="#22FF88" />
              </linearGradient>
            </defs>
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.16)"
              strokeWidth={strokeWidth}
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={isClaimed ? '#22FF88' : `url(#${gradientId})`}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-[stroke-dashoffset] duration-150 ease-linear"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center">
            {isClaimed ? (
              <Check size={20} strokeWidth={2.8} className="text-[#22FF88]" />
            ) : (
              <Coins
                size={19}
                className={isPaused ? 'text-zinc-400' : 'text-[#F5C451]'}
              />
            )}
          </div>
        </div>

        <span
          className={`font-mono text-[11px] font-bold tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] whitespace-nowrap ${
            isClaimed ? 'text-[#22FF88]' : isPaused ? 'text-zinc-300' : 'text-white'
          }`}
        >
          {isClaimed
            ? 'Sudah Diklaim'
            : isPaused
            ? 'Dijeda'
            : `+${formatRupiah(rewardAmountIdr)}`}
        </span>
      </div>
    </div>
  );
}
