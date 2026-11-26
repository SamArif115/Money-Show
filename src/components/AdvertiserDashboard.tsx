import { AlertCircle, ArrowRight, CheckCircle2, Cloud, Film, LogIn, Megaphone, PlayCircle, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { SAMPLE_VIDEO_PRESETS, TARGET_AUDIENCE_OPTIONS } from '../data/seedData';
import type { CreateCampaignInput, UserRole, VideoAd } from '../types/moneyShow';
import { formatCompactCount, formatRupiah, formatTimeAgo } from '../utils/format';

interface AdvertiserDashboardProps {
  videos: VideoAd[];
  brandDefaultName: string;
  userRole: UserRole;
  isCloudSynced: boolean;
  isSigningIn: boolean;
  onSignInGoogle: () => void;
  onCreateCampaign: (input: CreateCampaignInput) => VideoAd;
  onGoToFeed: () => void;
  onSwitchToAdvertiser: () => void;
}

const BUDGET_PRESETS = [30_000, 75_000, 150_000, 300_000];
const REWARD_OPTIONS = [150, 250, 500];

export function AdvertiserDashboard({
  videos,
  brandDefaultName,
  userRole,
  isCloudSynced,
  isSigningIn,
  onSignInGoogle,
  onCreateCampaign,
  onGoToFeed,
  onSwitchToAdvertiser,
}: AdvertiserDashboardProps) {
  const [title, setTitle] = useState('');
  const [brandName, setBrandName] = useState(brandDefaultName);
  const [videoUrl, setVideoUrl] = useState(SAMPLE_VIDEO_PRESETS[0].url);
  const [description, setDescription] = useState('');
  const [ctaLabel, setCtaLabel] = useState('Kunjungi Penawaran');
  const [ctaUrl, setCtaUrl] = useState('https://moneyshow.id/promo');
  const [targetAudience, setTargetAudience] = useState(TARGET_AUDIENCE_OPTIONS[0]);
  const [budgetRaw, setBudgetRaw] = useState('75000');
  const [rewardPerViewIdr, setRewardPerViewIdr] = useState<number>(150);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdAd, setCreatedAd] = useState<VideoAd | null>(null);
  const [previewStatus, setPreviewStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('loading');
  const [previewDurationSec, setPreviewDurationSec] = useState<number | null>(null);

  const isUrlSyntaxValid = useMemo(
    () => /^https?:\/\/.+/i.test(videoUrl.trim()),
    [videoUrl]
  );

  useEffect(() => {
    if (!isUrlSyntaxValid) {
      setPreviewStatus('idle');
      setPreviewDurationSec(null);
      return;
    }
    setPreviewStatus('loading');
    setPreviewDurationSec(null);
  }, [videoUrl, isUrlSyntaxValid]);

  const budgetIdr = useMemo(() => {
    const num = Number(budgetRaw.replace(/[^0-9]/g, ''));
    return Number.isFinite(num) ? num : 0;
  }, [budgetRaw]);

  const viewerPoolIdr = useMemo(() => Math.round(budgetIdr * 0.7), [budgetIdr]);
  const platformFeeIdr = useMemo(() => Math.max(0, budgetIdr - viewerPoolIdr), [budgetIdr, viewerPoolIdr]);

  const estimatedPaidViewers = useMemo(() => {
    if (viewerPoolIdr <= 0 || rewardPerViewIdr <= 0) return 0;
    return Math.floor(viewerPoolIdr / rewardPerViewIdr);
  }, [viewerPoolIdr, rewardPerViewIdr]);

  const userCampaigns = useMemo(
    () => videos.filter((v) => v.isUserCreated),
    [videos]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (title.trim().length < 5) {
      setErrorMsg('Judul iklan minimal 5 karakter agar jelas bagi penonton.');
      return;
    }
    if (!isUrlSyntaxValid) {
      setErrorMsg('Masukkan URL video MP4 yang valid (diawali http:// atau https://).');
      return;
    }
    if (previewStatus === 'error') {
      setErrorMsg('Video pratinjau gagal dimuat. Pastikan tautan MP4 bisa diputar sebelum menayangkan iklan.');
      return;
    }
    if (budgetIdr < 15_000) {
      setErrorMsg('Anggaran iklan minimal adalah Rp 15.000.');
      return;
    }

    const newAd = onCreateCampaign({
      title,
      brandName: brandName.trim() || brandDefaultName,
      description,
      videoUrl,
      ctaLabel,
      ctaUrl,
      targetAudience,
      budgetIdr,
      rewardPerViewIdr,
    });

    setCreatedAd(newAd);
    setTitle('');
    setDescription('');
  };

  return (
    <div className="min-h-[100dvh] pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-12 px-4 sm:px-6 lg:px-10 pt-6 max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <p className="text-xs font-semibold text-[#F5C451]">
            Dashboard Pengiklan
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-1">
            Pasang Iklan Video
          </h1>
          <p className="text-sm text-zinc-400 mt-1 max-w-xl">
            Tayangkan video pendek Anda langsung di feed Beranda Money Show dan bayar hanya untuk penonton yang menonton hingga hadiah penuh.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {!isCloudSynced ? (
            <button
              type="button"
              onClick={onSignInGoogle}
              disabled={isSigningIn}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-zinc-200 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 disabled:opacity-55"
            >
              <LogIn size={15} className="text-[#22FF88]" />
              <span>{isSigningIn ? 'Menghubungkan...' : 'Masuk Google (Sync Cloud)'}</span>
            </button>
          ) : (
            <span className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0F1E17] border border-[#22FF88]/30 text-xs font-medium text-[#22FF88] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
              <Cloud size={15} />
              <span>Cloud Aktif</span>
            </span>
          )}

          {userRole !== 'advertiser' && (
            <button
              type="button"
              onClick={onSwitchToAdvertiser}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#161922] hover:bg-[#1E222E] border border-[#F5C451]/40 text-xs font-semibold text-[#F5C451] transition-colors whitespace-nowrap shrink-0"
            >
              Aktifkan Mode Pengiklan
            </button>
          )}
        </div>
      </header>

      {/* Success Banner after campaign publish */}
      {createdAd && (
        <div
          role="status"
          className="rounded-2xl bg-[#0F1E17] border border-[#22FF88]/40 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 size={22} className="text-[#22FF88] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-sm font-bold text-white">
                Kampanye &ldquo;{createdAd.title}&rdquo; Sudah Tayang di Beranda
              </h2>
              <p className="text-xs text-zinc-300 mt-0.5">
                Anggaran {formatRupiah(createdAd.budgetIdr)} siap membayar{' '}
                <span className="font-mono font-bold text-[#22FF88] tabular-nums">
                  {createdAd.targetViewers.toLocaleString('id-ID')} penonton
                </span>{' '}
                ({formatRupiah(createdAd.rewardPerViewIdr)}/tonton).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToFeed}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#22FF88] text-[#070709] text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-105 transition-all whitespace-nowrap shrink-0"
          >
            <span>Lihat di Beranda</span>
            <ArrowRight size={15} />
          </button>
        </div>
      )}

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form Column */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-2xl bg-[#111319] border border-white/10 p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <h2 className="font-display text-lg font-bold text-white">
              Buat Kampanye Baru
            </h2>
            <span className="text-xs text-zinc-400">Tayang Instan ke Feed</span>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-red-500/10 border border-red-500/35 px-4 py-3 text-xs font-medium text-red-300"
            >
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="ad-title" className="block text-xs font-medium text-zinc-300">
                Judul Iklan
              </label>
              <input
                id="ad-title"
                type="text"
                required
                minLength={5}
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Promo Kopi Susu Gula Aren Beli 1 Gratis 1"
                className="w-full min-h-[46px] rounded-xl bg-[#090A0D] border border-white/15 px-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#F5C451]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ad-brand" className="block text-xs font-medium text-zinc-300">
                Nama Brand / Pengiklan
              </label>
              <input
                id="ad-brand"
                type="text"
                maxLength={80}
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="Nama usaha atau brand"
                className="w-full min-h-[46px] rounded-xl bg-[#090A0D] border border-white/15 px-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#F5C451]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ad-audience" className="block text-xs font-medium text-zinc-300">
                Target Penonton
              </label>
              <select
                id="ad-audience"
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                className="w-full min-h-[46px] rounded-xl bg-[#090A0D] border border-white/15 px-3.5 text-sm text-white focus:outline-none focus:border-[#F5C451]"
              >
                {TARGET_AUDIENCE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt} className="bg-[#111319]">
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="ad-video-url" className="block text-xs font-medium text-zinc-300">
              URL Video (MP4 Publik)
            </label>
            <input
              id="ad-video-url"
              type="url"
              required
              maxLength={500}
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://.../video.mp4"
              className="w-full min-h-[46px] rounded-xl bg-[#090A0D] border border-white/15 px-3.5 font-mono text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#F5C451]"
            />
            <div className="flex flex-wrap gap-2 pt-1">
              {SAMPLE_VIDEO_PRESETS.slice(0, 4).map((preset) => {
                const selected = videoUrl === preset.url;
                return (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setVideoUrl(preset.url)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-[11px] font-medium border transition-colors ${
                      selected
                        ? 'bg-[#F5C451]/15 border-[#F5C451]/60 text-[#F5C451]'
                        : 'bg-[#090A0D] border-white/10 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Live Video Preview Box */}
            <div className="mt-3 rounded-2xl bg-[#090A0D] border border-white/10 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                  <PlayCircle size={15} className="text-[#F5C451]" />
                  <span>Pratinjau Video Sebelum Tayang</span>
                </span>
                <span
                  className={`text-[11px] font-medium ${
                    previewStatus === 'ready'
                      ? 'text-[#22FF88]'
                      : previewStatus === 'error'
                      ? 'text-red-400'
                      : 'text-zinc-400'
                  }`}
                >
                  {previewStatus === 'ready'
                    ? `Siap tayang${previewDurationSec ? ` · ${previewDurationSec} dtk` : ''}`
                    : previewStatus === 'error'
                    ? 'Tautan tidak dapat diputar'
                    : previewStatus === 'loading'
                    ? 'Memuat pratinjau...'
                    : 'Masukkan URL MP4'}
                </span>
              </div>

              {isUrlSyntaxValid ? (
                previewStatus === 'error' ? (
                  <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-4 flex items-center gap-3 text-xs text-red-300">
                    <AlertCircle size={18} className="shrink-0" />
                    <span>
                      Video gagal dimuat dari URL tersebut. Pilih salah satu video sampel atau gunakan tautan MP4 publik yang valid.
                    </span>
                  </div>
                ) : (
                  <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black border border-white/10">
                    <video
                      key={videoUrl}
                      src={videoUrl}
                      controls
                      muted
                      playsInline
                      preload="metadata"
                      onLoadedMetadata={(e) => {
                        const dur = Math.round(e.currentTarget.duration || 0);
                        setPreviewDurationSec(dur > 0 ? dur : null);
                        setPreviewStatus('ready');
                      }}
                      onCanPlay={() => setPreviewStatus('ready')}
                      onError={() => setPreviewStatus('error')}
                      className="h-full w-full object-contain bg-black"
                    />
                  </div>
                )
              ) : (
                <div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-zinc-500">
                  Masukkan URL video MP4 untuk memeriksa pratinjau tayangan.
                </div>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ad-desc" className="block text-xs font-medium text-zinc-300">
              Deskripsi Penawaran (Opsional)
            </label>
            <textarea
              id="ad-desc"
              rows={2}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Jelaskan keunggulan produk atau promo singkat untuk penonton..."
              className="w-full rounded-xl bg-[#090A0D] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#F5C451]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="ad-cta-label" className="block text-xs font-medium text-zinc-300">
                Teks Tombol CTA
              </label>
              <input
                id="ad-cta-label"
                type="text"
                maxLength={60}
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="Beli Sekarang"
                className="w-full min-h-[46px] rounded-xl bg-[#090A0D] border border-white/15 px-3.5 text-sm text-white focus:outline-none focus:border-[#F5C451]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ad-cta-url" className="block text-xs font-medium text-zinc-300">
                Tautan Tujuan CTA
              </label>
              <input
                id="ad-cta-url"
                type="url"
                maxLength={500}
                value={ctaUrl}
                onChange={(e) => setCtaUrl(e.target.value)}
                placeholder="https://tokoanda.com"
                className="w-full min-h-[46px] rounded-xl bg-[#090A0D] border border-white/15 px-3.5 font-mono text-xs text-white focus:outline-none focus:border-[#F5C451]"
              />
            </div>
          </div>

          {/* Budget & Reward Configuration */}
          <div className="pt-2 border-t border-white/10 space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="ad-budget" className="text-xs font-medium text-zinc-300">
                  Anggaran Iklan (Rupiah)
                </label>
                <span className="text-[11px] text-zinc-400">Minimal Rp 15.000</span>
              </div>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-zinc-400">
                  Rp
                </span>
                <input
                  id="ad-budget"
                  type="text"
                  inputMode="numeric"
                  value={budgetRaw}
                  onChange={(e) => setBudgetRaw(e.target.value.replace(/[^0-9]/g, ''))}
                  className="w-full min-h-[48px] rounded-xl bg-[#090A0D] border border-white/15 pl-10 pr-4 font-mono text-base font-bold text-[#F5C451] tabular-nums focus:outline-none focus:border-[#F5C451]"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {BUDGET_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setBudgetRaw(String(preset))}
                    className={`min-h-[40px] rounded-xl font-mono text-xs font-semibold tabular-nums border transition-colors ${
                      budgetIdr === preset
                        ? 'bg-[#F5C451] text-[#070709] border-[#F5C451]'
                        : 'bg-[#090A0D] text-zinc-300 border-white/10 hover:border-white/25'
                    }`}
                  >
                    {formatRupiah(preset)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-zinc-300">
                Bayaran per Penonton
              </span>
              <div className="grid grid-cols-3 gap-2">
                {REWARD_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setRewardPerViewIdr(opt)}
                    className={`min-h-[44px] rounded-xl font-mono text-xs font-semibold tabular-nums border transition-colors ${
                      rewardPerViewIdr === opt
                        ? 'bg-[#22FF88]/15 text-[#22FF88] border-[#22FF88]'
                        : 'bg-[#090A0D] text-zinc-300 border-white/10 hover:border-white/25'
                    }`}
                  >
                    {formatRupiah(opt)} / tonton
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[50px] rounded-xl bg-gradient-to-r from-[#F5C451] to-[#D4A024] hover:brightness-105 active:scale-[0.99] text-[#070709] font-display text-sm font-extrabold flex items-center justify-center gap-2 transition-all shadow-lg shadow-[#F5C451]/10"
          >
            <Megaphone size={18} />
            <span>Tayangkan Iklan ke Beranda</span>
          </button>
        </form>

        {/* Right Column: Auto Calculator & Active Campaigns */}
        <div className="lg:col-span-5 space-y-6">
          {/* Live Estimation & Transparent 70/30 Split Card */}
          <div className="rounded-2xl bg-[#111319] border border-white/10 p-5 sm:p-6 space-y-5">
            <div>
              <p className="text-xs font-medium text-zinc-400">
                Kalkulasi Otomatis Jangkauan
              </p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-3xl sm:text-4xl font-extrabold text-[#22FF88] tabular-nums">
                  {estimatedPaidViewers.toLocaleString('id-ID')}
                </span>
                <span className="text-sm font-semibold text-zinc-300">
                  Penonton Terbayar
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                Dihitung dari alokasi 70% dana penonton ({formatRupiah(viewerPoolIdr)}) dibagi{' '}
                {formatRupiah(rewardPerViewIdr)} per tayangan penuh.
              </p>
            </div>

            {/* Transparent 70/30 Revenue Split Breakdown */}
            <div className="rounded-xl bg-[#090A0D] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Rincian Bagi Hasil Transparan</span>
                <span className="font-mono text-zinc-400 tabular-nums">
                  Total {formatRupiah(budgetIdr)}
                </span>
              </div>

              <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-white/10">
                <div
                  className="h-full bg-[#22FF88]"
                  style={{ width: '70%' }}
                  title="70% Bayaran Penonton"
                />
                <div
                  className="h-full bg-[#F5C451]"
                  style={{ width: '30%' }}
                  title="30% Biaya Platform"
                />
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-300">
                    70% Dana Bayaran Penonton
                  </span>
                  <span className="font-mono font-bold text-[#22FF88] tabular-nums">
                    {formatRupiah(viewerPoolIdr)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-400">
                    30% Biaya Platform &amp; Anti-Bot
                  </span>
                  <span className="font-mono font-semibold text-[#F5C451] tabular-nums">
                    {formatRupiah(platformFeeIdr)}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="rounded-xl bg-[#090A0D] border border-white/5 p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                  <Users size={13} className="text-[#F5C451]" />
                  <span>Target Segmen</span>
                </div>
                <p className="text-xs font-semibold text-white mt-1.5 line-clamp-2">
                  {targetAudience}
                </p>
              </div>
              <div className="rounded-xl bg-[#090A0D] border border-white/5 p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                  <Film size={13} className="text-[#22FF88]" />
                  <span>Hadiah / Tonton</span>
                </div>
                <p className="font-mono text-xs font-bold text-[#22FF88] mt-1.5 tabular-nums">
                  {formatRupiah(rewardPerViewIdr)} / Penonton
                </p>
              </div>
            </div>
          </div>

          {/* User's Active Campaigns */}
          <div className="rounded-2xl bg-[#111319] border border-white/10 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-white">
                Kampanye Saya ({userCampaigns.length})
              </h2>
              <span className="text-xs text-zinc-400">
                {isCloudSynced ? 'Tersinkronisasi Cloud' : 'Tersimpan Lokal'}
              </span>
            </div>

            {userCampaigns.length === 0 ? (
              <div className="rounded-xl bg-[#090A0D] border border-white/5 p-5 text-center space-y-1.5">
                <p className="text-sm font-medium text-zinc-300">
                  Belum ada kampanye yang dibuat
                </p>
                <p className="text-xs text-zinc-500">
                  Isi formulir di sebelah kiri untuk langsung menayangkan iklan Anda di Beranda.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {userCampaigns.map((camp) => {
                  const pct = Math.min(
                    100,
                    Math.round((camp.viewsCount / Math.max(1, camp.targetViewers)) * 100)
                  );
                  return (
                    <div
                      key={camp.id}
                      className="rounded-xl bg-[#090A0D] border border-white/10 p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-white truncate">
                            {camp.title}
                          </h3>
                          <p className="text-xs text-zinc-400 mt-0.5">
                            {camp.brandName} · {formatTimeAgo(camp.createdAt)}
                          </p>
                        </div>
                        <span className="font-mono text-xs font-bold text-[#22FF88] tabular-nums shrink-0">
                          {formatRupiah(camp.rewardPerViewIdr)}/view
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-zinc-400">
                          <span>
                            Penonton:{' '}
                            <strong className="font-mono text-zinc-200 tabular-nums">
                              {formatCompactCount(camp.viewsCount)} /{' '}
                              {camp.targetViewers.toLocaleString('id-ID')}
                            </strong>
                          </span>
                          <span className="font-mono tabular-nums text-[#F5C451]">
                            Sisa {formatRupiah(camp.remainingBudgetIdr)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#F5C451] to-[#22FF88] transition-all duration-300"
                            style={{ width: `${pct === 0 ? 0 : Math.max(3, pct)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
