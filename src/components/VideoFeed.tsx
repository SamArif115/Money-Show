import {
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  ExternalLink,
  Film,
  Heart,
  MessageCircle,
  Pause,
  Play,
  Send,
  Share2,
  ShieldCheck,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TabId, VideoAd } from '../types/moneyShow';
import { formatCompactCount, formatRupiah, formatTimeAgo } from '../utils/format';
import { RewardProgressRing } from './RewardProgressRing';

interface VideoFeedProps {
  videos: VideoAd[];
  balanceIdr: number;
  claimedVideoIds: string[];
  watchStreakCount: number;
  onClaimReward: (videoId: string, resetStreak?: boolean) => number;
  onToggleLike: (videoId: string) => void;
  onAddComment: (videoId: string, text: string) => void;
  onShare: (videoId: string) => void;
  onNavigateTab: (tab: TabId) => void;
  onActiveVideoChange?: (videoId: string | null) => void;
}

const REWARD_DURATION_MS = 7_000;
const VERIFY_INTERVAL_VIDEOS = 3;
const VERIFY_TIMEOUT_SEC = 10;

interface VideoSlideProps {
  video: VideoAd;
  isActive: boolean;
  isMuted: boolean;
  isClaimed: boolean;
  isTabVisible: boolean;
  isBlockedByModal: boolean;
  justVerifiedVideoId: string | null;
  skippedVerifySignal: { videoId: string; nonce: number } | null;
  balanceIdr: number;
  balancePulse: boolean;
  onToggleMute: () => void;
  onCompleteWatch: (video: VideoAd) => boolean; // returns true if credited immediately
  onTriggerBalancePulse: () => void;
  onToggleLike: (videoId: string) => void;
  onOpenComments: (video: VideoAd) => void;
  onShareVideo: (video: VideoAd) => void;
  onOpenOffer: (video: VideoAd) => void;
  onNavigateWallet: () => void;
}

function VideoSlide({
  video,
  isActive,
  isMuted,
  isClaimed,
  isTabVisible,
  isBlockedByModal,
  justVerifiedVideoId,
  skippedVerifySignal,
  balanceIdr,
  balancePulse,
  onToggleMute,
  onCompleteWatch,
  onTriggerBalancePulse,
  onToggleLike,
  onOpenComments,
  onShareVideo,
  onOpenOffer,
  onNavigateWallet,
}: VideoSlideProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [userPaused, setUserPaused] = useState(false);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [showResumeFlash, setShowResumeFlash] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [progress, setProgress] = useState(isClaimed ? 100 : 0);
  const [showCoinBurst, setShowCoinBurst] = useState(false);
  const progressRef = useRef(isClaimed ? 100 : 0);
  const hasTriggeredCompletionRef = useRef(isClaimed);
  const coinBurstTimerRef = useRef<number | null>(null);
  const resumeFlashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (coinBurstTimerRef.current) window.clearTimeout(coinBurstTimerRef.current);
      if (resumeFlashTimerRef.current) window.clearTimeout(resumeFlashTimerRef.current);
    };
  }, []);

  const triggerCoinBurst = useCallback(() => {
    setShowCoinBurst(true);
    if (coinBurstTimerRef.current) window.clearTimeout(coinBurstTimerRef.current);
    coinBurstTimerRef.current = window.setTimeout(() => setShowCoinBurst(false), 2200);
  }, []);

  useEffect(() => {
    hasTriggeredCompletionRef.current = isClaimed;
    if (isClaimed) {
      progressRef.current = 100;
      setProgress(100);
    }
  }, [isClaimed]);

  useEffect(() => {
    if (skippedVerifySignal?.videoId === video.id && !isClaimed) {
      hasTriggeredCompletionRef.current = false;
      progressRef.current = 0;
      setProgress(0);
    }
  }, [skippedVerifySignal, video.id, isClaimed]);

  useEffect(() => {
    if (justVerifiedVideoId === video.id) {
      triggerCoinBurst();
      onTriggerBalancePulse();
    }
  }, [justVerifiedVideoId, video.id, onTriggerBalancePulse, triggerCoinBurst]);

  // Reset user pause state only when switching active slide
  useEffect(() => {
    if (!isActive) {
      setIsVideoPlaying(false);
      setUserPaused(false);
    }
  }, [isActive]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = isMuted;
  }, [isMuted]);

  // Play or pause HTMLVideoElement cleanly without resetting userPaused/videoError
  useEffect(() => {
    const el = videoRef.current;
    if (!el || videoError) return;

    if (isActive && !userPaused && isTabVisible && !isBlockedByModal) {
      const playPromise = el.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          setIsVideoPlaying(false);
        });
      }
    } else {
      el.pause();
    }
  }, [isActive, userPaused, isTabVisible, isBlockedByModal, videoError]);

  const effectivelyPaused = userPaused || !isTabVisible || isBlockedByModal;
  const canAdvanceTimer =
    isActive &&
    !effectivelyPaused &&
    !isClaimed &&
    (isVideoPlaying || videoError);

  useEffect(() => {
    if (!canAdvanceTimer) return;

    const stepMs = 100;
    const increment = (stepMs / REWARD_DURATION_MS) * 100;

    const timer = window.setInterval(() => {
      if (hasTriggeredCompletionRef.current) return;

      const next = Math.min(100, progressRef.current + increment);
      progressRef.current = next;
      setProgress(next);

      if (next >= 100) {
        hasTriggeredCompletionRef.current = true;
        const creditedNow = onCompleteWatch(video);
        if (creditedNow) {
          triggerCoinBurst();
          onTriggerBalancePulse();
        }
      }
    }, stepMs);

    return () => window.clearInterval(timer);
  }, [canAdvanceTimer, video, onCompleteWatch, onTriggerBalancePulse, triggerCoinBurst]);

  const handleTogglePlay = () => {
    const nextPaused = !userPaused;
    setUserPaused(nextPaused);
    if (!nextPaused) {
      setShowResumeFlash(true);
      if (resumeFlashTimerRef.current) window.clearTimeout(resumeFlashTimerRef.current);
      resumeFlashTimerRef.current = window.setTimeout(() => setShowResumeFlash(false), 500);
    }
  };

  return (
    <section
      aria-label={`Iklan ${video.brandName}: ${video.title}`}
      className="relative h-full w-full snap-start snap-always overflow-hidden bg-[#070709] select-none"
    >
      {!videoError ? (
        <video
          ref={videoRef}
          src={video.videoUrl}
          playsInline
          loop
          muted={isMuted}
          preload="metadata"
          onPlaying={() => setIsVideoPlaying(true)}
          onPause={() => setIsVideoPlaying(false)}
          onWaiting={() => setIsVideoPlaying(false)}
          onError={() => setVideoError(true)}
          onClick={handleTogglePlay}
          className="h-full w-full object-cover cursor-pointer"
        />
      ) : (
        <div
          onClick={handleTogglePlay}
          className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-[#14161D] via-[#0B0C10] to-[#1A1408] p-8 text-center cursor-pointer"
        >
          <div className="w-16 h-16 rounded-2xl bg-[#F5C451]/15 border border-[#F5C451]/30 flex items-center justify-center mb-4">
            <Film size={30} className="text-[#F5C451]" />
          </div>
          <p className="text-xs font-medium text-[#F5C451] mb-1">
            {video.brandName}
          </p>
          <h3 className="font-display text-lg font-bold text-white max-w-xs">
            {video.title}
          </h3>
          <p className="mt-2 text-xs text-zinc-400 max-w-xs">
            Pratinjau visual kampanye aktif. Progres hadiah berjalan selama tayangan aktif.
          </p>
        </div>
      )}

      {/* Center Pause Indicator when tapped */}
      {userPaused && (
        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label="Video dijeda, ketuk untuk melanjutkan"
          className="absolute inset-0 m-auto w-fit h-fit flex flex-col items-center gap-2.5 z-10 focus-visible:outline-none"
        >
          <span className="w-16 h-16 rounded-full bg-black/70 backdrop-blur-md border border-white/20 flex items-center justify-center text-white shadow-xl transition-transform active:scale-95">
            <Play size={28} className="ml-1 fill-white" />
          </span>
          <span className="rounded-lg bg-black/75 px-3 py-1 text-xs font-semibold text-zinc-100 backdrop-blur-sm">
            Dijeda · Ketuk untuk putar
          </span>
        </button>
      )}

      {/* Brief Resume Flash Indicator */}
      {!userPaused && showResumeFlash && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 m-auto w-16 h-16 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center text-white z-10 animate-ping"
        >
          <Play size={24} className="ml-0.5 fill-white" />
        </div>
      )}

      {/* Top Scrim & Real-time Balance + Mute + Reward Ring */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 z-20 bg-gradient-to-b from-black/85 via-black/45 to-transparent px-4 pt-[max(0.875rem,env(safe-area-inset-top))] pb-10">
        <div className="flex items-start justify-between gap-3">
          {/* Left: Real-time Balance & Mute/Unmute Corner Control */}
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onNavigateWallet}
              className={`min-h-[44px] flex items-center gap-2 rounded-2xl px-3.5 py-2 backdrop-blur-md border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22FF88] ${
                balancePulse
                  ? 'bg-[#22FF88]/20 border-[#22FF88] scale-[1.03]'
                  : 'bg-black/60 border-white/15 hover:bg-black/75'
              }`}
              title="Lihat dompet dan riwayat penghasilan"
            >
              <Coins size={17} className="text-[#F5C451] shrink-0" />
              <div className="text-left leading-tight">
                <span className="block text-[10px] text-zinc-400 font-medium">
                  Saldo Anda
                </span>
                <span
                  className={`font-mono text-sm font-bold tabular-nums ${
                    balancePulse ? 'text-[#22FF88]' : 'text-white'
                  }`}
                >
                  {formatRupiah(balanceIdr)}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Nyalakan suara video' : 'Bisukan suara video'}
              title={isMuted ? 'Suara Mati (Ketuk untuk nyalakan)' : 'Suara Aktif'}
              className="min-h-[44px] px-3 flex items-center justify-center gap-1.5 rounded-2xl bg-black/60 hover:bg-black/75 border border-white/15 text-zinc-200 backdrop-blur-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C451]"
            >
              {isMuted ? (
                <>
                  <VolumeX size={17} className="text-zinc-300" />
                  <span className="text-[11px] font-medium text-zinc-300 hidden sm:inline">
                    Bisu
                  </span>
                </>
              ) : (
                <>
                  <Volume2 size={17} className="text-[#22FF88]" />
                  <span className="text-[11px] font-medium text-[#22FF88] hidden sm:inline">
                    Suara
                  </span>
                </>
              )}
            </button>
          </div>

          {/* Right: Circular Reward Progress Ring */}
          <div className="pointer-events-auto">
            <RewardProgressRing
              progress={progress}
              rewardAmountIdr={video.rewardPerViewIdr}
              isClaimed={isClaimed}
              isPaused={effectivelyPaused}
              showCoinBurst={showCoinBurst}
            />
          </div>
        </div>
      </div>

      {/* Right Interaction Column: Like, Comments, Share, Pause/Play */}
      <div className="absolute right-3 bottom-[calc(13rem+env(safe-area-inset-bottom))] lg:bottom-40 z-20 flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={() => onToggleLike(video.id)}
          aria-label={video.isLiked ? 'Batal suka' : 'Sukai video'}
          className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-1 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C451] rounded-xl"
        >
          <span
            className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md border transition-transform active:scale-90 ${
              video.isLiked
                ? 'bg-[#F5C451]/20 border-[#F5C451]/60 text-[#F5C451]'
                : 'bg-black/55 border-white/15 text-white group-hover:bg-black/75'
            }`}
          >
            <Heart
              size={21}
              className={video.isLiked ? 'fill-[#F5C451] text-[#F5C451]' : ''}
            />
          </span>
          <span className="font-mono text-[11px] font-semibold text-white tabular-nums drop-shadow">
            {formatCompactCount(video.likesCount)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpenComments(video)}
          aria-label="Buka komentar"
          className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-1 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C451] rounded-xl"
        >
          <span className="w-11 h-11 rounded-full bg-black/55 group-hover:bg-black/75 border border-white/15 backdrop-blur-md flex items-center justify-center text-white transition-transform active:scale-90">
            <MessageCircle size={21} />
          </span>
          <span className="font-mono text-[11px] font-semibold text-white tabular-nums drop-shadow">
            {formatCompactCount(
              typeof video.commentsCount === 'number'
                ? Math.max(video.commentsCount, video.comments.length)
                : video.comments.length
            )}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onShareVideo(video)}
          aria-label="Bagikan iklan"
          className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-1 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C451] rounded-xl"
        >
          <span className="w-11 h-11 rounded-full bg-black/55 group-hover:bg-black/75 border border-white/15 backdrop-blur-md flex items-center justify-center text-white transition-transform active:scale-90">
            <Share2 size={20} />
          </span>
          <span className="font-mono text-[11px] font-semibold text-white tabular-nums drop-shadow">
            {formatCompactCount(video.sharesCount)}
          </span>
        </button>

        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label={userPaused ? 'Putar video' : 'Jeda video'}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-black/55 hover:bg-black/75 border border-white/15 backdrop-blur-md text-zinc-200 transition-transform active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C451]"
        >
          {userPaused ? <Play size={18} className="ml-0.5" /> : <Pause size={18} />}
        </button>
      </div>

      {/* Bottom Overlay: Sponsored Label, Sudah Diklaim indicator, Ad Metadata, CTA */}
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-20 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-4 pt-16 pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-4">
        <div className="pointer-events-auto pr-14 space-y-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
            <span className="font-semibold text-[#F5C451]">Sponsored / Iklan</span>
            <span aria-hidden="true" className="text-zinc-500">
              ·
            </span>
            <span className="text-zinc-300 font-medium">{video.brandHandle}</span>
            {isClaimed && (
              <>
                <span aria-hidden="true" className="text-zinc-500">
                  ·
                </span>
                <span className="text-[#22FF88] font-semibold">Sudah Diklaim</span>
              </>
            )}
            {video.isUserCreated && (
              <>
                <span aria-hidden="true" className="text-zinc-500">
                  ·
                </span>
                <span className="text-zinc-200 font-medium">Kampanye Anda</span>
              </>
            )}
          </div>

          <h2 className="font-display text-base font-bold text-white leading-snug line-clamp-2">
            {video.title}
          </h2>

          <p className="text-xs text-zinc-300/90 leading-relaxed line-clamp-2">
            {video.description}
          </p>
        </div>

        {/* Full-width Thumb-Zone CTA Button */}
        <div className="pointer-events-auto mt-3">
          <button
            type="button"
            onClick={() => onOpenOffer(video)}
            className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#F5C451] to-[#E0A92B] hover:brightness-105 active:scale-[0.99] text-[#070709] font-semibold text-sm px-4 flex items-center justify-between transition-all shadow-lg shadow-black/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22FF88]"
          >
            <span className="truncate">{video.ctaLabel}</span>
            <span className="flex items-center gap-1.5 text-xs font-bold shrink-0 ml-2">
              <span>{video.brandName}</span>
              <ArrowUpRight size={17} strokeWidth={2.5} />
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}

export function VideoFeed({
  videos,
  balanceIdr,
  claimedVideoIds,
  watchStreakCount,
  onClaimReward,
  onToggleLike,
  onAddComment,
  onShare,
  onNavigateTab,
  onActiveVideoChange,
}: VideoFeedProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [isTabVisible, setIsTabVisible] = useState(
    typeof document !== 'undefined' ? document.visibilityState === 'visible' : true
  );
  const [balancePulse, setBalancePulse] = useState(false);
  const [commentsVideoId, setCommentsVideoId] = useState<string | null>(null);
  const [offerVideo, setOfferVideo] = useState<VideoAd | null>(null);
  const [commentInput, setCommentInput] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Anti-cheat verification modal state (every 3 completed watches)
  const [verifyVideo, setVerifyVideo] = useState<VideoAd | null>(null);
  const [verifySecondsLeft, setVerifySecondsLeft] = useState(VERIFY_TIMEOUT_SEC);
  const [selectedBrandOption, setSelectedBrandOption] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [justVerifiedVideoId, setJustVerifiedVideoId] = useState<string | null>(null);
  const [skippedVerifySignal, setSkippedVerifySignal] = useState<{
    videoId: string;
    nonce: number;
  } | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const verifiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
      if (verifiedTimerRef.current) window.clearTimeout(verifiedTimerRef.current);
    };
  }, []);

  const activeVideo = videos[activeIndex] || videos[0];
  const commentsVideo = videos.find((v) => v.id === commentsVideoId) || null;

  useEffect(() => {
    onActiveVideoChange?.(commentsVideoId || activeVideo?.id || null);
  }, [activeVideo?.id, commentsVideoId, onActiveVideoChange]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      setIsTabVisible(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  // Stable countdown timer for anti-cheat verification pop-up
  const isVerifyOpen = Boolean(verifyVideo);
  useEffect(() => {
    if (!isVerifyOpen) return;

    const interval = window.setInterval(() => {
      setVerifySecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isVerifyOpen]);

  const verifyOptions = useMemo(() => {
    if (!verifyVideo) return [];
    const distractors = videos
      .filter((v) => v.id !== verifyVideo.id && v.brandName !== verifyVideo.brandName)
      .map((v) => v.brandName)
      .filter((name, i, arr) => arr.indexOf(name) === i)
      .slice(0, 2);

    while (distractors.length < 2) {
      distractors.push(
        distractors.length === 0 ? 'Kopi Nusantara' : 'Astra Digital'
      );
    }

    const list = [verifyVideo.brandName, ...distractors];
    const seed = verifyVideo.id
      .split('')
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const shift = seed % list.length;
    return [...list.slice(shift), ...list.slice(0, shift)];
  }, [verifyVideo, videos]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  const triggerBalancePulse = useCallback(() => {
    setBalancePulse(true);
    if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = window.setTimeout(() => setBalancePulse(false), 1400);
  }, []);

  const handleCompleteWatch = useCallback(
    (video: VideoAd): boolean => {
      if (claimedVideoIds.includes(video.id)) return false;

      const nextCount = watchStreakCount + 1;
      if (nextCount % VERIFY_INTERVAL_VIDEOS === 0) {
        setVerifyVideo(video);
        setVerifySecondsLeft(VERIFY_TIMEOUT_SEC);
        setSelectedBrandOption(null);
        setVerifyError(null);
        return false; // Wait for human verification pop-up before crediting
      }

      const gained = onClaimReward(video.id, false);
      return gained > 0;
    },
    [claimedVideoIds, watchStreakCount, onClaimReward]
  );

  const handleConfirmVerification = () => {
    if (!verifyVideo) return;

    if (verifySecondsLeft <= 0) {
      setVerifyError('Waktu 10 detik telah habis. Ketuk "Ulangi Timer" untuk mencoba lagi.');
      return;
    }

    if (selectedBrandOption !== verifyVideo.brandName) {
      setVerifyError('Pilih nama brand yang sesuai dengan iklan yang baru ditonton.');
      return;
    }

    const gained = onClaimReward(verifyVideo.id, true);
    if (gained > 0) {
      setJustVerifiedVideoId(verifyVideo.id);
      showToast(`Verifikasi berhasil! +${formatRupiah(gained)} masuk ke saldo.`);
      if (verifiedTimerRef.current) window.clearTimeout(verifiedTimerRef.current);
      verifiedTimerRef.current = window.setTimeout(() => setJustVerifiedVideoId(null), 2400);
    }
    setVerifyVideo(null);
  };

  const handleSkipVerification = () => {
    if (verifyVideo) {
      setSkippedVerifySignal({ videoId: verifyVideo.id, nonce: Date.now() });
    }
    setVerifyVideo(null);
  };

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const slides = Array.from(container.children) as HTMLElement[];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const idx = slides.indexOf(entry.target as HTMLElement);
            if (idx !== -1) {
              setActiveIndex(idx);
            }
          }
        }
      },
      {
        root: container,
        threshold: 0.6,
      }
    );

    slides.forEach((slide) => observer.observe(slide));
    return () => observer.disconnect();
  }, [videos.length]);

  const scrollToIndex = (nextIdx: number) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const clamped = Math.max(0, Math.min(videos.length - 1, nextIdx));
    const target = container.children[clamped] as HTMLElement | undefined;
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleShareVideo = (video: VideoAd) => {
    onShare(video.id);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(`${window.location.origin}/?ad=${video.id}`).catch(() => {});
    }
    showToast(`Tautan "${video.brandName}" disalin untuk dibagikan.`);
  };

  const handleSendComment = (e: React.FormEvent, targetVideoId: string) => {
    e.preventDefault();
    if (!commentInput.trim()) return;
    onAddComment(targetVideoId, commentInput);
    setCommentInput('');
  };

  const isModalOpen = Boolean(verifyVideo || commentsVideo || offerVideo);

  return (
    <div className="relative h-[100dvh] lg:h-screen w-full flex flex-col lg:flex-row lg:items-center lg:justify-center lg:gap-8 lg:px-8 lg:py-6 overflow-hidden">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-[#161922]/95 border border-[#22FF88]/40 px-4 py-2.5 text-xs font-medium text-white shadow-xl backdrop-blur-md whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}

      {/* Center Vertical Video Stage */}
      <div className="relative w-full h-[100dvh] lg:w-[410px] lg:h-[min(860px,calc(100vh-3rem))] lg:rounded-3xl lg:border lg:border-white/10 lg:shadow-2xl overflow-hidden bg-black shrink-0">
        <div
          ref={scrollContainerRef}
          className="h-full w-full overflow-y-scroll snap-y snap-mandatory no-scrollbar"
        >
          {videos.map((video, idx) => (
            <VideoSlide
              key={video.id}
              video={video}
              isActive={idx === activeIndex}
              isMuted={isMuted}
              isClaimed={claimedVideoIds.includes(video.id)}
              isTabVisible={isTabVisible}
              isBlockedByModal={isModalOpen}
              justVerifiedVideoId={justVerifiedVideoId}
              skippedVerifySignal={skippedVerifySignal}
              balanceIdr={balanceIdr}
              balancePulse={balancePulse}
              onToggleMute={() => setIsMuted((m) => !m)}
              onCompleteWatch={handleCompleteWatch}
              onTriggerBalancePulse={triggerBalancePulse}
              onToggleLike={onToggleLike}
              onOpenComments={(v) => setCommentsVideoId(v.id)}
              onShareVideo={handleShareVideo}
              onOpenOffer={(v) => setOfferVideo(v)}
              onNavigateWallet={() => onNavigateTab('wallet')}
            />
          ))}
        </div>
      </div>

      {/* Desktop Companion Panel */}
      {activeVideo && (
        <aside className="hidden lg:flex lg:flex-col lg:w-[380px] xl:w-[420px] lg:h-[min(860px,calc(100vh-3rem))] justify-between gap-5 py-2">
          <div className="space-y-5 overflow-y-auto no-scrollbar pr-1">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-[#F5C451]">
                  Tayangan Aktif {activeIndex + 1} dari {videos.length}
                </p>
                <h1 className="font-display text-xl font-bold text-white mt-0.5">
                  {activeVideo.brandName}
                </h1>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollToIndex(activeIndex - 1)}
                  disabled={activeIndex === 0}
                  aria-label="Video sebelumnya"
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-[#14161D] border border-white/10 flex items-center justify-center text-zinc-200 hover:bg-[#1D202A] disabled:opacity-35 transition-colors"
                >
                  <ChevronUp size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToIndex(activeIndex + 1)}
                  disabled={activeIndex >= videos.length - 1}
                  aria-label="Video berikutnya"
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-[#14161D] border border-white/10 flex items-center justify-center text-zinc-200 hover:bg-[#1D202A] disabled:opacity-35 transition-colors"
                >
                  <ChevronDown size={18} />
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-[#12141B] border border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Hadiah Tonton</span>
                {claimedVideoIds.includes(activeVideo.id) ? (
                  <span className="font-mono font-bold text-[#22FF88]">
                    Sudah Diklaim
                  </span>
                ) : (
                  <span className="font-mono font-bold text-[#22FF88] tabular-nums">
                    +{formatRupiah(activeVideo.rewardPerViewIdr)}
                  </span>
                )}
              </div>
              <p className="text-sm font-semibold text-white leading-snug">
                {activeVideo.title}
              </p>
              <p className="text-xs text-zinc-400 leading-relaxed">
                {activeVideo.description}
              </p>
              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-zinc-400">
                <span>
                  Verifikasi berikutnya:{' '}
                  <strong className="font-mono text-zinc-200 tabular-nums">
                    {VERIFY_INTERVAL_VIDEOS - (watchStreakCount % VERIFY_INTERVAL_VIDEOS)} video lagi
                  </strong>
                </span>
                <span className="font-mono tabular-nums text-zinc-300">
                  {formatCompactCount(activeVideo.viewsCount)} ditonton
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-zinc-400">
                Daftar Video Iklan
              </h3>
              <div className="space-y-2">
                {videos.map((v, idx) => {
                  const isCurrent = idx === activeIndex;
                  const claimed = claimedVideoIds.includes(v.id);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => scrollToIndex(idx)}
                      className={`w-full min-h-[48px] text-left rounded-xl px-3.5 py-2.5 border transition-colors flex items-center justify-between gap-3 ${
                        isCurrent
                          ? 'bg-[#171A24] border-[#F5C451]/50 text-white'
                          : 'bg-[#101218] border-white/5 text-zinc-300 hover:bg-[#151821]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{v.title}</p>
                        <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                          {v.brandName} · {claimed ? 'Sudah Diklaim' : 'Siap ditonton'}
                        </p>
                      </div>
                      <span
                        className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                          claimed ? 'text-zinc-500' : 'text-[#22FF88]'
                        }`}
                      >
                        {claimed ? 'Diklaim' : `+${formatRupiah(v.rewardPerViewIdr)}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl bg-[#12141B] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-zinc-300">
                  Komentar ({Math.max(activeVideo.commentsCount ?? 0, activeVideo.comments.length)})
                </h3>
              </div>
              <div className="space-y-2.5 max-h-40 overflow-y-auto no-scrollbar">
                {activeVideo.comments.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-2">
                    Belum ada komentar. Jadilah yang pertama memberi ulasan.
                  </p>
                ) : (
                  activeVideo.comments.map((c) => (
                    <div key={c.id} className="text-xs space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-zinc-200">{c.author}</span>
                        <span className="text-zinc-500">{formatTimeAgo(c.createdAt)}</span>
                      </div>
                      <p className="text-zinc-300 leading-relaxed">{c.text}</p>
                    </div>
                  ))
                )}
              </div>
              <form
                onSubmit={(e) => handleSendComment(e, activeVideo.id)}
                className="flex items-center gap-2 pt-2 border-t border-white/10"
              >
                <input
                  type="text"
                  maxLength={400}
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder="Tulis komentar..."
                  className="flex-1 min-h-[40px] rounded-xl bg-[#0A0B0E] border border-white/10 px-3 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#22FF88]"
                />
                <button
                  type="submit"
                  aria-label="Kirim komentar"
                  className="min-h-[40px] min-w-[40px] rounded-xl bg-[#22FF88] text-[#070709] flex items-center justify-center hover:brightness-105 transition-all"
                >
                  <Send size={15} />
                </button>
              </form>
            </div>
          </div>
        </aside>
      )}

      {/* Anti-Cheat Watch Verification Pop-up (every 3 videos) */}
      {verifyVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="verify-dialog-title"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#12141C] border border-[#F5C451]/40 p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#F5C451]/15 border border-[#F5C451]/35 flex items-center justify-center shrink-0">
                  <ShieldCheck size={20} className="text-[#F5C451]" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#F5C451]">
                    Verifikasi Penonton Aktif
                  </p>
                  <h3 id="verify-dialog-title" className="font-display text-base font-bold text-white">
                    Klaim {formatRupiah(verifyVideo.rewardPerViewIdr)}
                  </h3>
                </div>
              </div>

              <div
                className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 border font-mono text-xs font-bold tabular-nums ${
                  verifySecondsLeft <= 3
                    ? 'bg-red-500/15 border-red-500/40 text-red-300'
                    : 'bg-[#090A0D] border-white/10 text-[#22FF88]'
                }`}
              >
                <Timer size={13} />
                <span>{verifySecondsLeft}s</span>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs text-zinc-300 leading-relaxed">
                Pilih nama brand iklan yang baru saja Anda tonton, lalu ketuk tombol{' '}
                <strong className="text-white">KLAIM KOIN</strong> sebelum waktu habis:
              </p>

              <div className="space-y-2">
                {verifyOptions.map((option) => {
                  const chosen = selectedBrandOption === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => {
                        setSelectedBrandOption(option);
                        setVerifyError(null);
                      }}
                      className={`w-full min-h-[44px] rounded-xl px-4 py-2.5 text-left text-sm font-medium border flex items-center justify-between transition-colors ${
                        chosen
                          ? 'bg-[#22FF88]/15 border-[#22FF88] text-white'
                          : 'bg-[#0A0B0E] border-white/10 text-zinc-300 hover:border-white/25'
                      }`}
                    >
                      <span>{option}</span>
                      {chosen && <CheckCircle2 size={17} className="text-[#22FF88]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {verifyError && (
              <p role="alert" className="text-xs font-medium text-red-300">
                {verifyError}
              </p>
            )}

            <div className="space-y-2">
              {verifySecondsLeft > 0 ? (
                <button
                  type="button"
                  onClick={handleConfirmVerification}
                  className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#F5C451] to-[#22FF88] text-[#070709] font-display text-sm font-extrabold tracking-wide flex items-center justify-center gap-2 hover:brightness-105 active:scale-[0.99] transition-all"
                >
                  <Coins size={18} />
                  <span>KLAIM KOIN (+{formatRupiah(verifyVideo.rewardPerViewIdr)})</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setVerifySecondsLeft(VERIFY_TIMEOUT_SEC);
                    setVerifyError(null);
                  }}
                  className="w-full min-h-[48px] rounded-xl bg-[#F5C451] text-[#070709] font-display text-sm font-extrabold"
                >
                  Ulangi Timer 10 Detik
                </button>
              )}

              <button
                type="button"
                onClick={handleSkipVerification}
                className="w-full min-h-[40px] text-xs font-medium text-zinc-400 hover:text-zinc-200"
              >
                Lewati (Hadiah Tidak Masuk)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Comments Bottom Sheet */}
      {commentsVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end justify-center lg:items-center"
          onClick={() => setCommentsVideoId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-3xl lg:rounded-3xl bg-[#12141B] border-t lg:border border-white/15 p-5 max-h-[75vh] flex flex-col pb-[max(1.25rem,env(safe-area-inset-bottom))]"
          >
            <div className="w-10 h-1.5 bg-zinc-700 rounded-full mx-auto mb-3 lg:hidden" />
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  Komentar ({Math.max(commentsVideo.commentsCount ?? 0, commentsVideo.comments.length)})
                </h3>
                <p className="text-xs text-zinc-400 truncate max-w-[260px]">
                  {commentsVideo.brandName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCommentsVideoId(null)}
                aria-label="Tutup komentar"
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/5"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3.5 no-scrollbar">
              {commentsVideo.comments.length === 0 ? (
                <p className="text-sm text-zinc-500 text-center py-6">
                  Belum ada komentar untuk iklan ini.
                </p>
              ) : (
                commentsVideo.comments.map((c) => (
                  <div key={c.id} className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-white">{c.author}</span>
                      <span className="text-zinc-500">{formatTimeAgo(c.createdAt)}</span>
                    </div>
                    <p className="text-sm text-zinc-300 leading-relaxed">{c.text}</p>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={(e) => handleSendComment(e, commentsVideo.id)}
              className="flex items-center gap-2 pt-3 border-t border-white/10"
            >
              <input
                type="text"
                maxLength={400}
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="Tulis komentar Anda..."
                className="flex-1 min-h-[44px] rounded-xl bg-[#0A0B0E] border border-white/15 px-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#22FF88]"
              />
              <button
                type="submit"
                aria-label="Kirim komentar"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-[#22FF88] text-[#070709] flex items-center justify-center font-semibold hover:brightness-105"
              >
                <Send size={17} />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* CTA Offer Detail Sheet */}
      {offerVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end justify-center lg:items-center p-0 lg:p-4"
          onClick={() => setOfferVideo(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl lg:rounded-3xl bg-[#13151D] border border-white/15 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-5"
          >
            <div className="w-10 h-1.5 bg-zinc-700 rounded-full mx-auto lg:hidden" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#F5C451]">
                  Penawaran Resmi · {offerVideo.brandName}
                </p>
                <h3 className="font-display text-lg font-bold text-white mt-1 leading-snug">
                  {offerVideo.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOfferVideo(null)}
                aria-label="Tutup detail penawaran"
                className="min-h-[44px] min-w-[44px] -mt-2 -mr-2 rounded-xl flex items-center justify-center text-zinc-400 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <p className="text-sm text-zinc-300 leading-relaxed">
              {offerVideo.description}
            </p>

            <div className="rounded-2xl bg-[#0A0B0E] border border-white/10 p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Target Penonton</span>
                <span className="text-zinc-200 font-medium">{offerVideo.targetAudience}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Tautan Penawaran</span>
                <span className="font-mono text-[#F5C451] truncate max-w-[200px]">
                  {offerVideo.ctaUrl}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setOfferVideo(null)}
                className="flex-1 min-h-[46px] rounded-xl bg-white/5 hover:bg-white/10 text-sm font-medium text-zinc-200 transition-colors"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  showToast(`Membuka promo ${offerVideo.brandName}`);
                  setOfferVideo(null);
                }}
                className="flex-1 min-h-[46px] rounded-xl bg-[#22FF88] hover:brightness-105 text-[#070709] text-sm font-bold flex items-center justify-center gap-2 transition-all"
              >
                <span>{offerVideo.ctaLabel}</span>
                <ExternalLink size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
