import {
  Check,
  Clapperboard,
  Coins,
  Megaphone,
  Pencil,
  RotateCcw,
  UserCheck,
} from 'lucide-react';
import { useState } from 'react';
import type { TabId, UserProfile, UserRole } from '../types/moneyShow';
import { formatRupiah } from '../utils/format';

interface ProfileViewProps {
  profile: UserProfile;
  balanceIdr: number;
  totalEarnedIdr: number;
  totalVideosWatched: number;
  userCampaignsCount: number;
  withdrawCount: number;
  onSwitchRole: (role: UserRole) => void;
  onUpdateProfile: (name: string, username: string) => void;
  onNavigateTab: (tab: TabId) => void;
  onResetDemo: () => void;
}

export function ProfileView({
  profile,
  balanceIdr,
  totalEarnedIdr,
  totalVideosWatched,
  userCampaignsCount,
  withdrawCount,
  onSwitchRole,
  onUpdateProfile,
  onNavigateTab,
  onResetDemo,
}: ProfileViewProps) {
  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState(profile.name);
  const [usernameInput, setUsernameInput] = useState(profile.username);
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const initials = profile.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    const cleanUser = usernameInput.trim().replace(/^@+/, '');
    if (cleanName.length < 2) {
      setEditError('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (cleanUser.length < 3) {
      setEditError('Username minimal 3 karakter.');
      return;
    }
    setEditError(null);
    onUpdateProfile(cleanName, cleanUser);
    setEditing(false);
  };

  const isAdvertiser = profile.role === 'advertiser';

  return (
    <div className="min-h-[100dvh] pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-12 px-4 sm:px-6 lg:px-10 pt-6 max-w-4xl mx-auto space-y-6">
      <header className="border-b border-white/10 pb-5">
        <p className="text-xs font-semibold text-[#F5C451]">
          Akun &amp; Preferensi Peran
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-1">
          Profil Pengguna
        </h1>
      </header>

      {/* Account Header Card */}
      <section className="rounded-2xl bg-[#111319] border border-white/10 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#F5C451] to-[#22FF88] p-[2px] shrink-0">
              <div className="w-full h-full rounded-[14px] bg-[#0B0C10] flex items-center justify-center font-display text-xl font-extrabold text-white">
                {initials || 'MS'}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-xl font-bold text-white">
                  {profile.name}
                </h2>
              </div>
              <p className="text-sm text-zinc-400">
                {profile.username} ·{' '}
                <span className={isAdvertiser ? 'text-[#F5C451]' : 'text-[#22FF88]'}>
                  {isAdvertiser ? 'Mode Pengiklan' : 'Mode Penonton'}
                </span>
              </p>
              <p className="text-xs text-zinc-500 mt-1">
                Bergabung{' '}
                {new Date(profile.joinedAt).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setNameInput(profile.name);
              setUsernameInput(profile.username);
              setEditing((prev) => !prev);
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-2 self-start sm:self-auto transition-colors"
          >
            <Pencil size={14} />
            <span>{editing ? 'Batal Edit' : 'Edit Profil'}</span>
          </button>
        </div>

        {editing && (
          <form
            onSubmit={handleSaveProfile}
            className="mt-5 pt-5 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <div className="space-y-1">
              <label htmlFor="profile-name" className="block text-xs text-zinc-400">
                Nama Lengkap
              </label>
              <input
                id="profile-name"
                type="text"
                required
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#090A0D] border border-white/15 px-3.5 text-sm text-white focus:outline-none focus:border-[#22FF88]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="profile-username" className="block text-xs text-zinc-400">
                Username
              </label>
              <input
                id="profile-username"
                type="text"
                required
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#090A0D] border border-white/15 px-3.5 text-sm text-white focus:outline-none focus:border-[#22FF88]"
              />
            </div>
            <div className="sm:col-span-2 flex items-center justify-between gap-3">
              {editError ? (
                <p role="alert" className="text-xs text-red-300 font-medium">
                  {editError}
                </p>
              ) : (
                <span />
              )}
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#22FF88] text-[#070709] text-xs font-bold flex items-center gap-1.5 hover:brightness-105"
              >
                <Check size={15} />
                <span>Simpan Perubahan</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Role Switcher Card */}
      <section className="rounded-2xl bg-[#111319] border border-white/10 p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Beralih Peran Akun
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Pilih peran aktif Anda di Money Show kapan saja tanpa kehilangan saldo atau riwayat.
            </p>
          </div>
          <UserCheck size={20} className="text-[#F5C451] shrink-0" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onSwitchRole('viewer')}
            className={`min-h-[76px] text-left rounded-xl p-4 border transition-all flex items-start gap-3.5 ${
              !isAdvertiser
                ? 'bg-[#22FF88]/10 border-[#22FF88] text-white'
                : 'bg-[#090A0D] border-white/10 text-zinc-400 hover:border-white/25 hover:text-zinc-200'
            }`}
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                !isAdvertiser ? 'bg-[#22FF88] text-[#070709]' : 'bg-white/5 text-zinc-400'
              }`}
            >
              <Clapperboard size={19} />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Mode Penonton</p>
              <p className="text-xs text-zinc-400 mt-0.5">
                Tonton video iklan di Beranda dan kumpulkan saldo Rupiah otomatis.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSwitchRole('advertiser')}
            className={`min-h-[76px] text-left rounded-xl p-4 border transition-all flex items-start gap-3.5 ${
              isAdvertiser
                ? 'bg-[#F5C451]/12 border-[#F5C451] text-white'
                : 'bg-[#090A0D] border-white/10 text-zinc-400 hover:border-white/25 hover:text-zinc-200'
            }`}
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isAdvertiser ? 'bg-[#F5C451] text-[#070709]' : 'bg-white/5 text-zinc-400'
              }`}
            >
              <Megaphone size={19} />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Mode Pengiklan</p>
              <p className="text-xs text-zinc-400 mt-0.5">
                Pasang kampanye video, atur target penonton, dan pantau anggaran.
              </p>
            </div>
          </button>
        </div>

        <div className="pt-2 flex flex-wrap gap-3">
          {isAdvertiser ? (
            <button
              type="button"
              onClick={() => onNavigateTab('advertiser')}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F5C451] text-[#070709] text-xs font-bold hover:brightness-105 transition-all"
            >
              Buka Dashboard Pengiklan
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigateTab('feed')}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#22FF88] text-[#070709] text-xs font-bold hover:brightness-105 transition-all"
            >
              Mulai Tonton Video Berbayar
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigateTab('wallet')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 transition-colors"
          >
            Lihat Dompet ({formatRupiah(balanceIdr)})
          </button>
        </div>
      </section>

      {/* Stats Grid */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[#111319] border border-white/10 p-4">
          <span className="text-xs text-zinc-400">Video Ditonton</span>
          <p className="font-mono text-2xl font-extrabold text-white tabular-nums mt-1">
            {totalVideosWatched}
          </p>
        </div>
        <div className="rounded-2xl bg-[#111319] border border-white/10 p-4">
          <span className="text-xs text-zinc-400">Total Penghasilan</span>
          <p className="font-mono text-xl font-extrabold text-[#22FF88] tabular-nums mt-1">
            {formatRupiah(totalEarnedIdr)}
          </p>
        </div>
        <div className="rounded-2xl bg-[#111319] border border-white/10 p-4">
          <span className="text-xs text-zinc-400">Kampanye Dibuat</span>
          <p className="font-mono text-2xl font-extrabold text-[#F5C451] tabular-nums mt-1">
            {userCampaignsCount}
          </p>
        </div>
        <div className="rounded-2xl bg-[#111319] border border-white/10 p-4">
          <span className="text-xs text-zinc-400">Penarikan Sukses</span>
          <p className="font-mono text-2xl font-extrabold text-white tabular-nums mt-1">
            {withdrawCount}
          </p>
        </div>
      </section>

      {/* Reset localStorage Demo Data */}
      <section className="rounded-2xl bg-[#111319] border border-white/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Coins size={18} className="text-zinc-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-white">
              Penyimpanan Lokal Browser Aktif
            </p>
            <p className="text-xs text-zinc-400 mt-0.5">
              Semua saldo, riwayat tontonan, dan iklan baru tersimpan otomatis di localStorage perangkat Anda.
            </p>
          </div>
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-300 flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <RotateCcw size={14} />
            <span>Reset Data Demo</span>
          </button>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white/5 text-xs text-zinc-300"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                onResetDemo();
                setConfirmReset(false);
              }}
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-red-500 text-white text-xs font-bold"
            >
              Konfirmasi Reset
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
