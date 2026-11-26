import { useCallback, useEffect, useState } from 'react';
import { INITIAL_STATE } from '../data/seedData';
import type {
  CreateCampaignInput,
  EWalletProvider,
  MoneyShowState,
  UserRole,
  VideoAd,
} from '../types/moneyShow';

const STORAGE_KEY = 'money_show_v1';

function loadInitialState(): MoneyShowState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<MoneyShowState>;
    if (!parsed || typeof parsed !== 'object') return INITIAL_STATE;

    return {
      balanceIdr:
        typeof parsed.balanceIdr === 'number' ? parsed.balanceIdr : INITIAL_STATE.balanceIdr,
      totalEarnedIdr:
        typeof parsed.totalEarnedIdr === 'number'
          ? parsed.totalEarnedIdr
          : INITIAL_STATE.totalEarnedIdr,
      totalWithdrawnIdr:
        typeof parsed.totalWithdrawnIdr === 'number'
          ? parsed.totalWithdrawnIdr
          : INITIAL_STATE.totalWithdrawnIdr,
      totalVideosWatched:
        typeof parsed.totalVideosWatched === 'number'
          ? parsed.totalVideosWatched
          : INITIAL_STATE.totalVideosWatched,
      watchStreakCount:
        typeof parsed.watchStreakCount === 'number'
          ? parsed.watchStreakCount
          : INITIAL_STATE.watchStreakCount,
      claimedVideoIds: Array.isArray(parsed.claimedVideoIds)
        ? parsed.claimedVideoIds
        : INITIAL_STATE.claimedVideoIds,
      videos:
        Array.isArray(parsed.videos) && parsed.videos.length > 0
          ? parsed.videos
          : INITIAL_STATE.videos,
      earningHistory: Array.isArray(parsed.earningHistory)
        ? parsed.earningHistory
        : INITIAL_STATE.earningHistory,
      withdrawHistory: Array.isArray(parsed.withdrawHistory)
        ? parsed.withdrawHistory
        : INITIAL_STATE.withdrawHistory,
      profile: parsed.profile?.name
        ? {
            name: parsed.profile.name,
            username: parsed.profile.username || '@pengguna',
            role: parsed.profile.role === 'advertiser' ? 'advertiser' : 'viewer',
            joinedAt: parsed.profile.joinedAt || INITIAL_STATE.profile.joinedAt,
          }
        : INITIAL_STATE.profile,
    };
  } catch {
    return INITIAL_STATE;
  }
}

export function useMoneyShowStore() {
  const [state, setState] = useState<MoneyShowState>(loadInitialState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }, [state]);

  const claimVideoReward = useCallback(
    (videoId: string, resetStreak = false): number => {
      if (state.claimedVideoIds.includes(videoId)) {
        return 0;
      }
      const currentTarget = state.videos.find((v) => v.id === videoId);
      if (!currentTarget) return 0;

      const earnedAmount = currentTarget.rewardPerViewIdr;
      const now = Date.now();

      setState((prev) => {
        if (prev.claimedVideoIds.includes(videoId)) {
          return prev;
        }
        const targetVideo = prev.videos.find((v) => v.id === videoId);
        if (!targetVideo) return prev;

        const reward = targetVideo.rewardPerViewIdr;
        const updatedVideos = prev.videos.map((v) => {
          if (v.id !== videoId) return v;
          return {
            ...v,
            viewsCount: v.viewsCount + 1,
            remainingBudgetIdr: Math.max(0, v.remainingBudgetIdr - reward),
          };
        });

        return {
          ...prev,
          balanceIdr: prev.balanceIdr + reward,
          totalEarnedIdr: prev.totalEarnedIdr + reward,
          totalVideosWatched: prev.totalVideosWatched + 1,
          watchStreakCount: resetStreak ? 0 : prev.watchStreakCount + 1,
          claimedVideoIds: [...prev.claimedVideoIds, videoId],
          videos: updatedVideos,
          earningHistory: [
            {
              id: `earn-${now}-${Math.random().toString(36).slice(2, 6)}`,
              videoId: targetVideo.id,
              videoTitle: targetVideo.title,
              brandName: targetVideo.brandName,
              amountIdr: reward,
              watchedAt: now,
            },
            ...prev.earningHistory,
          ],
        };
      });

      return earnedAmount;
    },
    [state.claimedVideoIds, state.videos]
  );

  const toggleLike = useCallback((videoId: string) => {
    setState((prev) => ({
      ...prev,
      videos: prev.videos.map((v) => {
        if (v.id !== videoId) return v;
        const nextLiked = !v.isLiked;
        return {
          ...v,
          isLiked: nextLiked,
          likesCount: Math.max(0, v.likesCount + (nextLiked ? 1 : -1)),
        };
      }),
    }));
  }, []);

  const addComment = useCallback((videoId: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      videos: prev.videos.map((v) => {
        if (v.id !== videoId) return v;
        return {
          ...v,
          comments: [
            {
              id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              author: prev.profile.name,
              text: trimmed,
              createdAt: Date.now(),
            },
            ...v.comments,
          ],
        };
      }),
    }));
  }, []);

  const incrementShare = useCallback((videoId: string) => {
    setState((prev) => ({
      ...prev,
      videos: prev.videos.map((v) =>
        v.id === videoId ? { ...v, sharesCount: v.sharesCount + 1 } : v
      ),
    }));
  }, []);

  const createCampaign = useCallback((input: CreateCampaignInput): VideoAd => {
    const now = Date.now();
    const cleanBrand = input.brandName.trim() || 'Pengiklan Money Show';
    const handleSlug = cleanBrand
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 18);

    const viewerPoolIdr = Math.round(input.budgetIdr * 0.7);
    const targetViewers = Math.max(
      1,
      Math.floor(viewerPoolIdr / Math.max(50, input.rewardPerViewIdr))
    );

    const newAd: VideoAd = {
      id: `ad-user-${now}`,
      title: input.title.trim(),
      brandName: cleanBrand,
      brandHandle: `@${handleSlug || 'brand'}`,
      description:
        input.description.trim() ||
        `Kampanye resmi untuk segmen ${input.targetAudience}.`,
      videoUrl: input.videoUrl.trim(),
      ctaLabel: input.ctaLabel.trim() || 'Lihat Penawaran',
      ctaUrl: input.ctaUrl.trim() || 'https://example.com',
      targetAudience: input.targetAudience,
      budgetIdr: input.budgetIdr,
      remainingBudgetIdr: viewerPoolIdr,
      rewardPerViewIdr: input.rewardPerViewIdr,
      targetViewers,
      viewsCount: 0,
      likesCount: 0,
      sharesCount: 0,
      isLiked: false,
      isUserCreated: true,
      comments: [],
      createdAt: now,
    };

    setState((prev) => ({
      ...prev,
      videos: [newAd, ...prev.videos],
    }));

    return newAd;
  }, []);

  const submitWithdraw = useCallback(
    (
      provider: EWalletProvider,
      accountNumber: string,
      amountIdr: number
    ): { ok: boolean; message: string } => {
      const cleanNumber = accountNumber.trim();
      if (amountIdr < 10_000) {
        return { ok: false, message: 'Minimal penarikan adalah Rp 10.000.' };
      }
      if (cleanNumber.length < 8) {
        return {
          ok: false,
          message: `Masukkan nomor ${provider} yang valid (minimal 8 digit).`,
        };
      }
      if (amountIdr > state.balanceIdr) {
        return {
          ok: false,
          message: 'Saldo Anda belum mencukupi untuk nominal penarikan ini.',
        };
      }

      const now = Date.now();
      setState((prev) => {
        if (amountIdr > prev.balanceIdr) {
          return prev;
        }
        return {
          ...prev,
          balanceIdr: prev.balanceIdr - amountIdr,
          totalWithdrawnIdr: prev.totalWithdrawnIdr + amountIdr,
          withdrawHistory: [
            {
              id: `wd-${now}`,
              provider,
              accountNumber: cleanNumber,
              amountIdr,
              status: 'Berhasil',
              createdAt: now,
            },
            ...prev.withdrawHistory,
          ],
        };
      });

      return {
        ok: true,
        message: `Penarikan Rp ${amountIdr.toLocaleString('id-ID')} ke ${provider} berhasil diproses.`,
      };
    },
    [state.balanceIdr]
  );

  const switchRole = useCallback((role: UserRole) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        role,
      },
    }));
  }, []);

  const updateProfileInfo = useCallback((name: string, username: string) => {
    const cleanName = name.trim();
    const rawUser = username.trim().replace(/^@+/, '');
    if (!cleanName) return;
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        name: cleanName,
        username: rawUser ? `@${rawUser}` : prev.profile.username,
      },
    }));
  }, []);

  const resetDemoData = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setState(INITIAL_STATE);
  }, []);

  return {
    state,
    claimVideoReward,
    toggleLike,
    addComment,
    incrementShare,
    createCampaign,
    submitWithdraw,
    switchRole,
    updateProfileInfo,
    resetDemoData,
  };
}
