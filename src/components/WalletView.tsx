import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Cloud, Coins, LogIn, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { EarningRecord, EWalletProvider, WithdrawRecord } from '../types/moneyShow';
import { formatDateTime, formatRupiah } from '../utils/format';

interface WalletViewProps {
  balanceIdr: number;
  totalEarnedIdr: number;
  totalWithdrawnIdr: number;
  earningHistory: EarningRecord[];
  withdrawHistory: WithdrawRecord[];
  isCloudSynced: boolean;
  isSigningIn: boolean;
  onSignInGoogle: () => void;
  onWithdraw: (
    provider: EWalletProvider,
    accountNumber: string,
    amountIdr: number
  ) => { ok: boolean; message: string };
  onGoToFeed: () => void;
}

const EWALLET_PROVIDERS: {
  id: EWalletProvider;
  label: string;
  accentClass: string;
}[] = [
  { id: 'DANA', label: 'DANA', accentClass: 'border-[#38BDF8] text-[#38BDF8] bg-[#38BDF8]/10' },
  { id: 'OVO', label: 'OVO', accentClass: 'border-[#A78BFA] text-[#C4B5FD] bg-[#A78BFA]/10' },
  { id: 'GoPay', label: 'GoPay', accentClass: 'border-[#22FF88] text-[#22FF88] bg-[#22FF88]/10' },
];

const MIN_WITHDRAW_IDR = 10_000;

type HistoryFilter = 'all' | 'earning' | 'withdraw';

export function WalletView({
  balanceIdr,
  totalEarnedIdr,
  totalWithdrawnIdr,
  earningHistory,
  withdrawHistory,
  isCloudSynced,
  isSigningIn,
  onSignInGoogle,
  onWithdraw,
  onGoToFeed,
}: WalletViewProps) {
  const [provider, setProvider] = useState<EWalletProvider>('DANA');
  const [accountNumber, setAccountNumber] = useState('081234567890');
  const [amountRaw, setAmountRaw] = useState('10000');
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const parsedAmount = useMemo(() => {
    const n = Number(amountRaw.replace(/[^0-9]/g, ''));
    return Number.isFinite(n) ? n : 0;
  }, [amountRaw]);

  const isEligibleToWithdraw = balanceIdr >= MIN_WITHDRAW_IDR;
  const shortfall = Math.max(0, MIN_WITHDRAW_IDR - balanceIdr);
  const progressToMin = Math.min(100, Math.round((balanceIdr / MIN_WITHDRAW_IDR) * 100));

  const combinedHistory = useMemo(() => {
    const earnings = earningHistory.map((e) => ({
      id: e.id,
      type: 'earning' as const,
      title: e.videoTitle,
      subtitle: e.brandName,
      amountIdr: e.amountIdr,
      timestamp: e.watchedAt,
    }));
    const withdrawals = withdrawHistory.map((w) => ({
      id: w.id,
      type: 'withdraw' as const,
      title: `Penarikan ke ${w.provider}`,
      subtitle: `${w.accountNumber} · ${w.status}`,
      amountIdr: w.amountIdr,
      timestamp: w.createdAt,
    }));

    const merged =
      filter === 'earning'
        ? earnings
        : filter === 'withdraw'
        ? withdrawals
        : [...earnings, ...withdrawals];

    return merged.sort((a, b) => b.timestamp - a.timestamp);
  }, [earningHistory, withdrawHistory, filter]);

  const handleWithdrawSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onWithdraw(provider, accountNumber, parsedAmount);
    setFeedback(res);
    if (res.ok) {
      setAmountRaw(String(MIN_WITHDRAW_IDR));
    }
  };

  return (
    <div className="min-h-[100dvh] pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-12 px-4 sm:px-6 lg:px-10 pt-6 max-w-6xl mx-auto space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <p className="text-xs font-semibold text-[#22FF88]">
            Dompet &amp; Penarikan
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-1">
            Saldo Penghasilan Anda
          </h1>
        </div>
        {isCloudSynced ? (
          <div className="inline-flex items-center gap-2 rounded-xl bg-[#0F1E17] border border-[#22FF88]/30 px-3.5 py-2 text-xs font-medium text-[#22FF88] self-start sm:self-auto">
            <Cloud size={15} />
            <span>Tersinkronisasi Cloud</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSignInGoogle}
            disabled={isSigningIn}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-[#F5C451]/40 text-xs font-semibold text-[#F5C451] flex items-center gap-2 self-start sm:self-auto transition-colors disabled:opacity-55"
          >
            <LogIn size={15} />
            <span>{isSigningIn ? 'Menghubungkan...' : 'Masuk Google untuk Simpan ke Cloud'}</span>
          </button>
        )}
      </header>

      {/* Top Balance Summary Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-gradient-to-br from-[#141720] via-[#101218] to-[#17140B] border border-[#F5C451]/30 p-6 flex flex-col justify-between gap-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="text-xs font-medium text-zinc-400">
                Total Saldo Dapat Ditarik
              </span>
              <p className="font-mono text-3xl sm:text-4xl font-extrabold text-[#22FF88] tabular-nums mt-1.5">
                {formatRupiah(balanceIdr)}
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#F5C451]/15 border border-[#F5C451]/30 flex items-center justify-center shrink-0">
              <Wallet size={24} className="text-[#F5C451]" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400">
                Syarat Minimal Penarikan:{' '}
                <strong className="font-mono text-zinc-200 tabular-nums">
                  {formatRupiah(MIN_WITHDRAW_IDR)}
                </strong>
              </span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  isEligibleToWithdraw ? 'text-[#22FF88]' : 'text-[#F5C451]'
                }`}
              >
                {isEligibleToWithdraw ? 'Siap Ditarik' : `Kurang ${formatRupiah(shortfall)}`}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#F5C451] to-[#22FF88] transition-all duration-300"
                style={{ width: `${progressToMin}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/10">
            <div>
              <span className="text-xs text-zinc-400">Total Terkumpul</span>
              <p className="font-mono text-base font-bold text-white tabular-nums mt-0.5">
                {formatRupiah(totalEarnedIdr)}
              </p>
            </div>
            <div>
              <span className="text-xs text-zinc-400">Total Ditarik</span>
              <p className="font-mono text-base font-bold text-[#F5C451] tabular-nums mt-0.5">
                {formatRupiah(totalWithdrawnIdr)}
              </p>
            </div>
          </div>
        </div>

        {/* Withdraw Form */}
        <form
          onSubmit={handleWithdrawSubmit}
          className="lg:col-span-5 rounded-2xl bg-[#111319] border border-white/10 p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-white">
              Tarik ke E-Wallet
            </h2>
            <span className="text-xs text-zinc-400">Instan</span>
          </div>

          {feedback && (
            <div
              role="status"
              className={`rounded-xl px-3.5 py-3 text-xs font-medium flex items-start gap-2 border ${
                feedback.ok
                  ? 'bg-[#22FF88]/10 border-[#22FF88]/40 text-[#22FF88]'
                  : 'bg-red-500/10 border-red-500/35 text-red-300'
              }`}
            >
              {feedback.ok && <CheckCircle2 size={16} className="shrink-0 mt-0.5" />}
              <span>{feedback.message}</span>
            </div>
          )}

          {/* E-Wallet Provider Picker */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-zinc-300">
              Pilih Tujuan E-Wallet
            </span>
            <div className="grid grid-cols-3 gap-2">
              {EWALLET_PROVIDERS.map((item) => {
                const active = provider === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setProvider(item.id)}
                    className={`min-h-[44px] rounded-xl text-xs font-bold border transition-colors ${
                      active
                        ? item.accentClass
                        : 'bg-[#090A0D] border-white/10 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Account Phone */}
          <div className="space-y-1.5">
            <label htmlFor="ewallet-phone" className="block text-xs font-medium text-zinc-300">
              Nomor {provider}
            </label>
            <input
              id="ewallet-phone"
              type="tel"
              inputMode="numeric"
              required
              minLength={8}
              maxLength={16}
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="08xxxxxxxxxx"
              className="w-full min-h-[46px] rounded-xl bg-[#090A0D] border border-white/15 px-3.5 font-mono text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#22FF88]"
            />
          </div>

          {/* Amount */}
          <div className="space-y-2">
            <label htmlFor="withdraw-amount" className="block text-xs font-medium text-zinc-300">
              Nominal Penarikan (Min. Rp 10.000)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-zinc-400">
                Rp
              </span>
              <input
                id="withdraw-amount"
                type="text"
                inputMode="numeric"
                value={amountRaw}
                onChange={(e) => setAmountRaw(e.target.value.replace(/[^0-9]/g, ''))}
                className="w-full min-h-[46px] rounded-xl bg-[#090A0D] border border-white/15 pl-10 pr-4 font-mono text-base font-bold text-white tabular-nums focus:outline-none focus:border-[#22FF88]"
              />
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {[10_000, 25_000, 50_000].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmountRaw(String(val))}
                  className="min-h-[38px] rounded-lg bg-[#090A0D] border border-white/10 hover:border-white/25 font-mono text-[11px] font-semibold text-zinc-300 tabular-nums"
                >
                  {val / 1000}rb
                </button>
              ))}
              <button
                type="button"
                onClick={() => setAmountRaw(String(Math.max(0, balanceIdr)))}
                className="min-h-[38px] rounded-lg bg-[#090A0D] border border-[#F5C451]/30 hover:border-[#F5C451] text-[11px] font-semibold text-[#F5C451]"
              >
                Semua
              </button>
            </div>
          </div>

          {isEligibleToWithdraw ? (
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-[#22FF88] hover:brightness-105 active:scale-[0.99] text-[#070709] font-display text-sm font-extrabold transition-all"
            >
              Tarik {formatRupiah(parsedAmount)} ke {provider}
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoToFeed}
              className="w-full min-h-[48px] rounded-xl bg-[#F5C451] hover:brightness-105 text-[#070709] font-display text-sm font-extrabold transition-all flex items-center justify-center gap-2"
            >
              <Coins size={17} />
              <span>Tonton Video untuk Tambah Saldo</span>
            </button>
          )}
        </form>
      </div>

      {/* History Section */}
      <section className="rounded-2xl bg-[#111319] border border-white/10 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Riwayat Penghasilan &amp; Penarikan
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Catatan lengkap setiap video iklan yang selesai ditonton dan penarikan saldo.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#090A0D] border border-white/10 self-start sm:self-auto">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'earning', label: 'Penghasilan' },
                { id: 'withdraw', label: 'Penarikan' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? 'bg-[#1B1E28] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {combinedHistory.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-sm font-medium text-zinc-300">
              Belum ada riwayat pada kategori ini
            </p>
            <p className="text-xs text-zinc-500">
              Mulai tonton video di Beranda untuk mengumpulkan saldo koin.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {combinedHistory.map((item) => {
              const isEarning = item.type === 'earning';
              return (
                <div
                  key={item.id}
                  className="py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                        isEarning
                          ? 'bg-[#22FF88]/10 border-[#22FF88]/25 text-[#22FF88]'
                          : 'bg-[#F5C451]/10 border-[#F5C451]/25 text-[#F5C451]'
                      }`}
                    >
                      {isEarning ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-zinc-400 truncate mt-0.5">
                        {item.subtitle} · {formatDateTime(item.timestamp)}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`font-mono text-sm font-bold tabular-nums shrink-0 ${
                      isEarning ? 'text-[#22FF88]' : 'text-[#F5C451]'
                    }`}
                  >
                    {isEarning ? '+' : '-'}
                    {formatRupiah(item.amountIdr)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
