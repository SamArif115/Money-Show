export type TabId = 'feed' | 'advertiser' | 'wallet' | 'profile';

export type UserRole = 'viewer' | 'advertiser';

export type EWalletProvider = 'DANA' | 'OVO' | 'GoPay';

export interface VideoComment {
  id: string;
  author: string;
  text: string;
  createdAt: number;
}

export interface VideoAd {
  id: string;
  title: string;
  brandName: string;
  brandHandle: string;
  description: string;
  videoUrl: string;
  ctaLabel: string;
  ctaUrl: string;
  targetAudience: string;
  budgetIdr: number;
  remainingBudgetIdr: number;
  rewardPerViewIdr: number;
  targetViewers: number;
  viewsCount: number;
  likesCount: number;
  sharesCount: number;
  isLiked: boolean;
  isUserCreated?: boolean;
  comments: VideoComment[];
  createdAt: number;
}

export interface EarningRecord {
  id: string;
  videoId: string;
  videoTitle: string;
  brandName: string;
  amountIdr: number;
  watchedAt: number;
}

export interface WithdrawRecord {
  id: string;
  provider: EWalletProvider;
  accountNumber: string;
  amountIdr: number;
  status: 'Berhasil';
  createdAt: number;
}

export interface UserProfile {
  name: string;
  username: string;
  role: UserRole;
  joinedAt: number;
}

export interface MoneyShowState {
  balanceIdr: number;
  totalEarnedIdr: number;
  totalWithdrawnIdr: number;
  totalVideosWatched: number;
  watchStreakCount: number;
  claimedVideoIds: string[];
  videos: VideoAd[];
  earningHistory: EarningRecord[];
  withdrawHistory: WithdrawRecord[];
  profile: UserProfile;
}

export interface CreateCampaignInput {
  title: string;
  brandName: string;
  description: string;
  videoUrl: string;
  ctaLabel: string;
  ctaUrl: string;
  targetAudience: string;
  budgetIdr: number;
  rewardPerViewIdr: number;
}
