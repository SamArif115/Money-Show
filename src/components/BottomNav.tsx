import { Clapperboard, Cloud, LogIn, Megaphone, User, Wallet } from 'lucide-react';
import type { TabId, UserRole } from '../types/moneyShow';
import { formatRupiah } from '../utils/format';

interface NavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  balanceIdr: number;
  role: UserRole;
  unclaimedCount: number;
  isCloudSynced?: boolean;
  isSigningIn?: boolean;
  onSignInGoogle?: () => void;
}

const NAV_ITEMS: {
  id: TabId;
  label: string;
  icon: typeof Clapperboard;
}[] = [
  { id: 'feed', label: 'Beranda', icon: Clapperboard },
  { id: 'advertiser', label: 'Pasang Iklan', icon: Megaphone },
  { id: 'wallet', label: 'Dompet', icon: Wallet },
  { id: 'profile', label: 'Profil', icon: User },
];

export function MobileBottomNav({ activeTab, onSelectTab }: Pick<NavProps, 'activeTab' | 'onSelectTab'>) {
  return (
    <nav
      aria-label="Navigasi utama"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[calc(4rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-[#0B0C10]/95 backdrop-blur-md border-t border-white/10"
    >
      <div className="grid grid-cols-4 h-16 max-w-lg mx-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-1 px-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22FF88] ${
                isActive ? 'text-[#22FF88]' : 'text-zinc-400 hover:text-zinc-200'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon
                size={21}
                strokeWidth={isActive ? 2.4 : 1.8}
                className={isActive ? 'text-[#22FF88]' : 'text-zinc-400'}
              />
              <span
                className={`text-[11px] leading-none whitespace-nowrap shrink-0 ${
                  isActive ? 'font-semibold text-[#22FF88]' : 'font-medium text-zinc-400'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function DesktopSideNav({
  activeTab,
  onSelectTab,
  balanceIdr,
  role,
  unclaimedCount,
  isCloudSynced,
  isSigningIn,
  onSignInGoogle,
}: NavProps) {
  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-white/10 bg-[#0A0B0E] px-5 py-6 justify-between">
      <div className="space-y-8">
        <div className="px-2">
          <button
            type="button"
            onClick={() => onSelectTab('feed')}
            className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C451] rounded-lg"
          >
            <span className="font-display text-2xl font-extrabold tracking-tight text-white whitespace-nowrap">
              Money <span className="text-[#F5C451]">Show</span>
            </span>
          </button>
        </div>

        <nav aria-label="Menu desktop" className="space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full min-h-[46px] flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22FF88] ${
                  isActive
                    ? 'bg-[#171922] text-[#22FF88] border border-white/10'
                    : 'text-zinc-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="flex items-center gap-3 whitespace-nowrap shrink-0">
                  <Icon
                    size={19}
                    strokeWidth={isActive ? 2.3 : 1.8}
                    className={isActive ? 'text-[#22FF88]' : 'text-zinc-400'}
                  />
                  <span>{item.label}</span>
                </span>
                {item.id === 'feed' && unclaimedCount > 0 && (
                  <span className="font-mono text-xs tabular-nums text-[#F5C451]">
                    {unclaimedCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 pt-6 border-t border-white/10">
        {!isCloudSynced && onSignInGoogle ? (
          <button
            type="button"
            onClick={onSignInGoogle}
            disabled={isSigningIn}
            className="w-full min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 border border-[#F5C451]/35 px-3.5 text-xs font-semibold text-[#F5C451] flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <LogIn size={15} />
            <span>{isSigningIn ? 'Menghubungkan...' : 'Masuk Google (Cloud)'}</span>
          </button>
        ) : isCloudSynced ? (
          <div className="rounded-xl bg-[#0F1E17] border border-[#22FF88]/30 px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#22FF88]">
            <Cloud size={15} className="shrink-0" />
            <span className="font-medium truncate">Sinkronisasi Cloud Aktif</span>
          </div>
        ) : null}

        <div className="rounded-2xl bg-[#13151C] border border-white/10 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Saldo Tersedia</span>
            <span className="text-[#F5C451] font-medium">
              {role === 'advertiser' ? 'Pengiklan' : 'Penonton'}
            </span>
          </div>
          <p className="font-mono text-xl font-bold text-[#22FF88] tabular-nums">
            {formatRupiah(balanceIdr)}
          </p>
          <button
            type="button"
            onClick={() => onSelectTab('wallet')}
            className="w-full min-h-[40px] mt-1 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-zinc-200 transition-colors"
          >
            Buka Dompet
          </button>
        </div>
      </div>
    </aside>
  );
}
