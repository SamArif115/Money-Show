import {
  Check,
  Clapperboard,
  Cloud,
  Coins,
  Copy,
  Gift,
  LogIn,
  LogOut,
  Megaphone,
  Pencil,
  RotateCcw,
  Share2,
  UserCheck,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  REFERRED_BONUS_IDR,
  REFERRER_BONUS_IDR,
  sanitizeReferralCode,
} from '../hooks/useMoneyShowStore';
import type { ReferralRecord, TabId, UserProfile, UserRole } from '../types/moneyShow';
import { formatDateTime, formatRupiah } from '../utils/format';

interface ProfileViewProps {
  profile: UserProfile;
  balanceIdr: number;
  totalEarnedIdr: number;
  totalVideosWatched: number;
  userCampaignsCount: number;
  withdrawCount: number;
  referrals: ReferralRecord[];
  pendingReferralCode: string | null;
  isCloudSynced: boolean;
  isCloudLoading: boolean;
  isSigningIn: boolean;
  authEmail: string | null;
  authError: string | null;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onRedeemReferral: (code: string) => Promise<{ ok: boolean; message: string }>;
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
  referrals,
  pendingReferralCode,
  isCloudSynced,
  isCloudLoading,
  isSigningIn,
  authEmail,
  authError,
  onSignInGoogle,
  onSignOutGoogle,
  onRedeemReferral,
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

  // Referral UI state
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const [redeemInput, setRedeemInput] = useState(pendingReferralCode || '');
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [redeemFeedback, setRedeemFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (pendingReferralCode && !redeemInput) {
      setRedeemInput(pendingReferralCode);
    }
  }, [pendingReferralCode, redeemInput]);

  const shareableReferralUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://moneyshow.id';
    return `${origin}/?ref=${encodeURIComponent(profile.referralCode)}`;
  }, [profile.referralCode]);

  const totalReferralBonusIdr = useMemo(() => {
    const fromRecords = referrals.reduce(
      (sum, item) => sum + (item.referrerClaimed ? item.referrerBonusIdr : 0),
      0
    );
    return Math.max(fromRecords, profile.referralCount * REFERRER_BONUS_IDR);
  }, [referrals, profile.referralCount]);

  const invitedCount = Math.max(profile.referralCount, referrals.length);

  const handleCopyReferralLink = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareableReferralUrl);
      }
      setCopiedLink(true);
      setShareStatus('Link referral berhasil disalin!');
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedLink(false);
        setShareStatus(null);
      }, 2600);
    } catch {
      setShareStatus('Salin tautan secara manual dari kotak di atas.');
    }
  };

  const handleShareReferralLink = async () => {
    const shareText = `Gabung Money Show pakai link saya dan langsung dapat bonus Rp ${REFERRED_BONUS_IDR.toLocaleString('id-ID')}! Kode: ${profile.referralCode}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Undang Teman ke Money Show',
          text: shareText,
          url: shareableReferralUrl,
        });
        return;
      } catch {
        // Fallback to clipboard copy if user dismisses share sheet
      }
    }
    await handleCopyReferralLink();
  };

  const handleRedeemSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRedeemFeedback(null);
    setIsRedeeming(true);
    try {
      const res = await onRedeemReferral(redeemInput);
      setRedeemFeedback(res);
      if (res.ok) {
        setRedeemInput('');
      }
    } finally {
      setIsRedeeming(false);
    }
  };

  const initials = profile.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    const cleanUser = usernameInput.trim().replace(/^@+/, '').replace(/[^a-zA-Z0-9_.]/g, '');
    if (cleanName.length < 2 || cleanName.length > 80) {
      setEditError('Nama lengkap harus antara 2 hingga 80 karakter.');
      return;
    }
    if (cleanUser.length < 3 || cleanUser.length > 39) {
      setEditError('Username harus 3–39 karakter (huruf, angka, titik, garis bawah).');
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

      {/* Cloud Sync & Google Authentication Card */}
      <section className="rounded-2xl bg-[#111319] border border-white/10 p-5 sm:p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${
                isCloudSynced
                  ? 'bg-[#22FF88]/12 border-[#22FF88]/35 text-[#22FF88]'
                  : 'bg-[#F5C451]/12 border-[#F5C451]/35 text-[#F5C451]'
              }`}
            >
              <Cloud size={20} />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white">
                {isCloudSynced
                  ? 'Akun Tersinkronisasi ke Cloud'
                  : isCloudLoading
                  ? 'Menyinkronkan Data Cloud...'
                  : 'Sinkronkan Saldo & Iklan ke Cloud'}
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                {isCloudSynced
                  ? `Terhubung sebagai ${authEmail || profile.username}. Saldo, riwayat tontonan, dan kampanye iklan Anda tersimpan otomatis secara real-time.`
                  : 'Masuk dengan akun Google untuk menyimpan saldo, klaim hadiah, riwayat penarikan, dan kampanye iklan secara permanen di database cloud.'}
              </p>
            </div>
          </div>

          {isCloudSynced ? (
            <button
              type="button"
              onClick={onSignOutGoogle}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-2 shrink-0 self-start sm:self-auto transition-colors"
            >
              <LogOut size={15} />
              <span>Keluar</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignInGoogle}
              disabled={isSigningIn || isCloudLoading}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#F5C451] to-[#22FF88] text-[#070709] text-xs font-extrabold flex items-center justify-center gap-2 shrink-0 self-start sm:self-auto hover:brightness-105 disabled:opacity-55 transition-all"
            >
              <LogIn size={15} />
              <span>{isSigningIn ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
            </button>
          )}
        </div>

        {authError && (
          <p role="alert" className="text-xs font-medium text-red-300">
            {authError}
          </p>
        )}
      </section>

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
                minLength={2}
                maxLength={80}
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
                minLength={3}
                maxLength={40}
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

      {/* Referral Program Card */}
      <section className="rounded-2xl bg-gradient-to-br from-[#13161F] via-[#111319] to-[#16140C] border border-[#F5C451]/30 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#F5C451]/15 border border-[#F5C451]/35 flex items-center justify-center shrink-0">
              <Gift size={21} className="text-[#F5C451]" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#F5C451]">
                Program Referral Money Show
              </p>
              <h2 className="font-display text-lg font-bold text-white mt-0.5">
                Undang Teman &amp; Dapat Bonus Saldo
              </h2>
              <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
                Bagikan tautan unik Anda. Teman yang bergabung mendapat{' '}
                <strong className="font-mono text-[#22FF88]">
                  +{formatRupiah(REFERRED_BONUS_IDR)}
                </strong>{' '}
                dan Anda mendapat{' '}
                <strong className="font-mono text-[#F5C451]">
                  +{formatRupiah(REFERRER_BONUS_IDR)}
                </strong>{' '}
                untuk setiap teman!
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-[#090A0D] border border-white/10 px-3.5 py-2 shrink-0 self-start">
            <span className="block text-[10px] text-zinc-400">Kode Referral Anda</span>
            <span className="font-mono text-sm font-extrabold text-[#F5C451] tracking-wider">
              {profile.referralCode}
            </span>
          </div>
        </div>

        {/* Shareable Link Row */}
        <div className="rounded-xl bg-[#090A0D] border border-white/10 p-3 space-y-2.5">
          <label
            htmlFor="referral-share-link"
            className="block text-[11px] font-medium text-zinc-400"
          >
            Tautan Undangan Unik Anda
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="referral-share-link"
              type="text"
              readOnly
              value={shareableReferralUrl}
              onClick={(e) => e.currentTarget.select()}
              className="w-full min-w-0 flex-1 min-h-[44px] rounded-xl bg-[#111319] border border-white/10 px-3.5 font-mono text-xs text-zinc-200 focus:outline-none focus:border-[#F5C451]"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyReferralLink}
                className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl bg-[#22FF88] hover:brightness-105 text-[#070709] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap"
              >
                {copiedLink ? <Check size={15} /> : <Copy size={15} />}
                <span>{copiedLink ? 'Tersalin!' : 'Salin Link'}</span>
              </button>
              <button
                type="button"
                onClick={handleShareReferralLink}
                className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Share2 size={15} className="text-[#F5C451]" />
                <span>Bagikan</span>
              </button>
            </div>
          </div>
          {shareStatus && (
            <p role="status" className="text-xs font-medium text-[#22FF88]">
              {shareStatus}
            </p>
          )}
        </div>

        {/* Referral Tracking Metrics */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-[#090A0D] border border-white/10 p-3.5 flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] text-zinc-400">Teman Diundang</span>
              <p className="font-mono text-xl font-extrabold text-white tabular-nums mt-0.5">
                {invitedCount}
              </p>
            </div>
            <Users size={20} className="text-[#F5C451] shrink-0" />
          </div>
          <div className="rounded-xl bg-[#090A0D] border border-white/10 p-3.5 flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] text-zinc-400">Total Bonus Referral</span>
              <p className="font-mono text-lg font-extrabold text-[#22FF88] tabular-nums mt-0.5">
                {formatRupiah(totalReferralBonusIdr)}
              </p>
            </div>
            <Coins size={20} className="text-[#22FF88] shrink-0" />
          </div>
        </div>

        {/* Redeem Friend Referral Code */}
        <div className="pt-4 border-t border-white/10 space-y-2.5">
          {profile.referredBy === 'none' ? (
            <form onSubmit={handleRedeemSubmit} className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="referral-code-input"
                  className="text-xs font-semibold text-zinc-200"
                >
                  Punya Kode Undangan Teman?
                </label>
                <span className="font-mono text-xs font-bold text-[#22FF88]">
                  Bonus +{formatRupiah(REFERRED_BONUS_IDR)}
                </span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="referral-code-input"
                  type="text"
                  minLength={4}
                  maxLength={24}
                  value={redeemInput}
                  onChange={(e) => setRedeemInput(sanitizeReferralCode(e.target.value))}
                  placeholder="Contoh: MS-AB12CD"
                  className="flex-1 min-h-[44px] rounded-xl bg-[#090A0D] border border-white/15 px-3.5 font-mono text-sm uppercase text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#22FF88]"
                />
                <button
                  type="submit"
                  disabled={isRedeeming || redeemInput.length < 4}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#F5C451] hover:brightness-105 text-[#070709] text-xs font-extrabold disabled:opacity-45 transition-all whitespace-nowrap"
                >
                  {isRedeeming ? 'Memproses...' : 'Klaim Bonus'}
                </button>
              </div>
              {redeemFeedback && (
                <p
                  role="status"
                  className={`text-xs font-medium ${
                    redeemFeedback.ok ? 'text-[#22FF88]' : 'text-red-300'
                  }`}
                >
                  {redeemFeedback.message}
                </p>
              )}
            </form>
          ) : (
            <div className="rounded-xl bg-[#0F1E17] border border-[#22FF88]/30 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="text-zinc-200 font-medium">
                Bonus undangan referral telah diklaim ke akun Anda
              </span>
              <span className="font-mono font-bold text-[#22FF88] shrink-0">
                +{formatRupiah(REFERRED_BONUS_IDR)}
              </span>
            </div>
          )}
        </div>

        {/* Invited Friends Tracker */}
        <div className="pt-3 border-t border-white/10 space-y-2.5">
          <h3 className="text-xs font-semibold text-zinc-300">
            Riwayat Undangan Teman ({referrals.length})
          </h3>
          {referrals.length === 0 ? (
            <p className="text-xs text-zinc-500">
              Belum ada teman yang mendaftar lewat tautan Anda. Bagikan link di atas untuk mulai mengumpulkan bonus!
            </p>
          ) : (
            <div className="space-y-2">
              {referrals.map((refItem) => (
                <div
                  key={refItem.id}
                  className="rounded-xl bg-[#090A0D] border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      {refItem.referredName}
                    </p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      {formatDateTime(refItem.createdAt)} ·{' '}
                      {refItem.referrerClaimed ? 'Bonus Masuk' : 'Memproses Bonus'}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#22FF88] tabular-nums shrink-0">
                    +{formatRupiah(refItem.referrerBonusIdr)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Storage & Reset Demo Data (Local Mode Only) */}
      {!isCloudSynced && (
        <section className="rounded-2xl bg-[#111319] border border-white/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Coins size={18} className="text-zinc-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-white">
                Penyimpanan Lokal Browser Aktif
              </p>
              <p className="text-xs text-zinc-400 mt-0.5">
                Data sementara tersimpan di perangkat Anda. Masuk dengan Google di atas untuk menyinkronkan ke cloud.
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
      )}
    </div>
  );
}
