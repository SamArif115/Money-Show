import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { INITIAL_STATE, INITIAL_VIDEOS } from '../data/seedData';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type {
  CreateCampaignInput,
  EarningRecord,
  EWalletProvider,
  MoneyShowState,
  ReferralRecord,
  UserRole,
  VideoAd,
  VideoComment,
  WithdrawRecord,
} from '../types/moneyShow';

const STORAGE_KEY = 'money_show_v1';
const PENDING_REF_KEY = 'money_show_pending_ref';

export const REFERRER_BONUS_IDR = 2_000;
export const REFERRED_BONUS_IDR = 1_500;

// Validation constants synchronized verbatim with firebase-blueprint.json
const MAX_NAME_LEN = 80;
const MAX_USERNAME_LEN = 40;
const MAX_TITLE_LEN = 160;
const MAX_BRAND_LEN = 80;
const MAX_DESC_LEN = 500;
const MAX_URL_LEN = 500;
const MAX_CTA_LABEL_LEN = 60;
const MAX_AUDIENCE_LEN = 100;
const MAX_COMMENT_LEN = 400;

function sanitizeName(raw: string | null | undefined, fallback = 'Pengguna Money Show'): string {
  const cleaned = (raw || '').trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LEN);
  return cleaned.length >= 2 ? cleaned : fallback;
}

function sanitizeUsername(raw: string | null | undefined, fallback = '@pengguna'): string {
  const stripped = (raw || '')
    .trim()
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9_.]/g, '')
    .slice(0, MAX_USERNAME_LEN - 1);
  if (stripped.length < 1) return fallback;
  return `@${stripped}`;
}

function sanitizeBrandHandle(brandName: string): string {
  const slug = brandName
    .toLowerCase()
    .replace(/[^a-z0-9_.]+/g, '')
    .slice(0, MAX_USERNAME_LEN - 1);
  return `@${slug.length >= 1 ? slug : 'brand'}`;
}

function sanitizeHttpUrl(raw: string, fallback: string): string {
  const trimmed = raw.trim().slice(0, MAX_URL_LEN);
  if (/^https?:\/\/.+/i.test(trimmed) && trimmed.length >= 8) {
    return trimmed;
  }
  return fallback;
}

export function sanitizeReferralCode(raw: string | null | undefined): string {
  return (raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_\-]/g, '')
    .slice(0, 24);
}

function generateReferralCode(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const suffix = (clean.slice(0, 6) + 'MS2026').slice(0, 6);
  return `MS-${suffix}`;
}

function readInitialPendingReferral(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = sanitizeReferralCode(params.get('ref'));
    if (fromUrl.length >= 4) {
      window.localStorage.setItem(PENDING_REF_KEY, fromUrl);
      return fromUrl;
    }
    const stored = sanitizeReferralCode(window.localStorage.getItem(PENDING_REF_KEY));
    return stored.length >= 4 ? stored : null;
  } catch {
    return null;
  }
}

function toMillis(ts: unknown, fallback = Date.now()): number {
  if (typeof ts === 'number' && Number.isFinite(ts)) return ts;
  if (ts && typeof ts === 'object' && 'toMillis' in ts) {
    const maybeFn = (ts as Timestamp).toMillis;
    if (typeof maybeFn === 'function') {
      return maybeFn.call(ts);
    }
  }
  return fallback;
}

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
      referrals: Array.isArray(parsed.referrals) ? parsed.referrals : INITIAL_STATE.referrals,
      profile: parsed.profile?.name
        ? {
            name: sanitizeName(parsed.profile.name, INITIAL_STATE.profile.name),
            username: sanitizeUsername(parsed.profile.username, INITIAL_STATE.profile.username),
            role: parsed.profile.role === 'advertiser' ? 'advertiser' : 'viewer',
            joinedAt: parsed.profile.joinedAt || INITIAL_STATE.profile.joinedAt,
            referralCode:
              sanitizeReferralCode(parsed.profile.referralCode) ||
              INITIAL_STATE.profile.referralCode,
            referredBy:
              typeof parsed.profile.referredBy === 'string' && parsed.profile.referredBy
                ? parsed.profile.referredBy
                : 'none',
            referralCount:
              typeof parsed.profile.referralCount === 'number'
                ? parsed.profile.referralCount
                : 0,
          }
        : INITIAL_STATE.profile,
    };
  } catch {
    return INITIAL_STATE;
  }
}

export function useMoneyShowStore() {
  const [localState, setLocalState] = useState<MoneyShowState>(loadInitialState);

  // Firebase Auth + Cloud Sync state
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isCloudLoading, setIsCloudLoading] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [asyncFatalError, setAsyncFatalError] = useState<Error | null>(null);

  // Referral state
  const [pendingReferralCode, setPendingReferralCode] = useState<string | null>(
    readInitialPendingReferral
  );
  const [referralBanner, setReferralBanner] = useState<string | null>(null);

  // Cloud-synced slices
  const [cloudAccount, setCloudAccount] = useState<{
    balanceIdr: number;
    totalEarnedIdr: number;
    totalWithdrawnIdr: number;
    totalVideosWatched: number;
    watchStreakCount: number;
    profile: MoneyShowState['profile'];
  } | null>(null);
  const [cloudClaimedIds, setCloudClaimedIds] = useState<string[]>([]);
  const [cloudEarnings, setCloudEarnings] = useState<EarningRecord[]>([]);
  const [cloudWithdrawals, setCloudWithdrawals] = useState<WithdrawRecord[]>([]);
  const [cloudAds, setCloudAds] = useState<VideoAd[]>([]);
  const [cloudReferrals, setCloudReferrals] = useState<ReferralRecord[]>([]);
  const [myReferralBonusRecord, setMyReferralBonusRecord] = useState<ReferralRecord | null>(null);
  const [likedAdIds, setLikedAdIds] = useState<Record<string, boolean>>({});
  const [commentsByAd, setCommentsByAd] = useState<Record<string, VideoComment[]>>({});
  const [activeCommentsAdId, setActiveCommentsAdId] = useState<string | null>(null);

  // Prevent duplicate async submissions in-flight
  const pendingClaimsRef = useRef<Set<string>>(new Set());
  const claimingReferralRef = useRef<Set<string>>(new Set());
  const autoRedeemedCodeRef = useRef<string | null>(null);

  if (asyncFatalError) {
    throw asyncFatalError;
  }

  const reportFirestoreError = useCallback(
    (error: unknown, operationType: OperationType, path: string | null) => {
      try {
        handleFirestoreError(error, operationType, path);
      } catch (wrapped) {
        setAsyncFatalError(
          wrapped instanceof Error ? wrapped : new Error(String(wrapped))
        );
      }
    },
    []
  );

  // Persist local mode state safely to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(localState));
    } catch {
      // Ignore storage quota errors
    }
  }, [localState]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setCloudAccount(null);
        setCloudClaimedIds([]);
        setCloudEarnings([]);
        setCloudWithdrawals([]);
        setCloudAds([]);
        setCloudReferrals([]);
        setMyReferralBonusRecord(null);
        setLikedAdIds({});
        setCommentsByAd({});
        setIsCloudLoading(false);
        pendingClaimsRef.current.clear();
        claimingReferralRef.current.clear();
        autoRedeemedCodeRef.current = null;
      }
    });
    return () => unsubscribe();
  }, []);

  // Bootstrap Firestore user/referralCode/seed docs and attach real-time onSnapshot listeners
  useEffect(() => {
    if (!authReady || !authUser) return;

    let cancelled = false;
    const uid = authUser.uid;
    const unsubscribers: Array<() => void> = [];

    const startSync = async () => {
      setIsCloudLoading(true);
      try {
        // 1. Ensure UserAccount document exists & has referral fields
        const userRef = doc(db, 'users', uid);
        let userSnap;
        try {
          userSnap = await getDoc(userRef);
        } catch (err) {
          reportFirestoreError(err, OperationType.GET, `users/${uid}`);
          return;
        }

        if (cancelled) return;

        let activeReferralCode = generateReferralCode(uid);
        let activeDisplayName = sanitizeName(
          authUser.displayName || localState.profile.name,
          'Pengguna Money Show'
        );

        if (!userSnap.exists()) {
          const initialUsername = sanitizeUsername(
            authUser.email?.split('@')[0] || localState.profile.username,
            '@pengguna'
          );
          const initialBalance = Math.max(
            0,
            Math.min(25_000, Math.round(localState.balanceIdr || INITIAL_STATE.balanceIdr))
          );
          const initialEarned = Math.max(
            initialBalance,
            Math.min(25_000, Math.round(localState.totalEarnedIdr || initialBalance))
          );

          try {
            await setDoc(userRef, {
              userId: uid,
              name: activeDisplayName,
              username: initialUsername,
              role: localState.profile.role === 'advertiser' ? 'advertiser' : 'viewer',
              balanceIdr: initialBalance,
              totalEarnedIdr: initialEarned,
              totalWithdrawnIdr: 0,
              totalVideosWatched: Math.max(0, Math.round(localState.totalVideosWatched || 0)),
              watchStreakCount: Math.max(0, Math.round(localState.watchStreakCount || 0)),
              lastClaimedVideoId: 'none',
              referralCode: activeReferralCode,
              referredBy: 'none',
              referralCount: 0,
              lastClaimedReferralId: 'none',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            reportFirestoreError(err, OperationType.CREATE, `users/${uid}`);
            return;
          }
        } else {
          const existingData = userSnap.data();
          activeDisplayName = sanitizeName(
            typeof existingData.name === 'string' ? existingData.name : activeDisplayName,
            'Pengguna Money Show'
          );
          if (typeof existingData.referralCode === 'string' && existingData.referralCode) {
            activeReferralCode = existingData.referralCode;
          } else {
            // Backfill referral fields for accounts created prior to referral rollout
            try {
              await updateDoc(userRef, {
                referralCode: activeReferralCode,
                referredBy: 'none',
                referralCount: 0,
                lastClaimedReferralId: 'none',
                updatedAt: serverTimestamp(),
              });
            } catch (err) {
              reportFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
              return;
            }
          }
        }

        if (cancelled) return;

        // Ensure referralCodes/{code} lookup document exists
        const codeRef = doc(db, 'referralCodes', activeReferralCode);
        try {
          const codeSnap = await getDoc(codeRef);
          if (!codeSnap.exists()) {
            await setDoc(codeRef, {
              code: activeReferralCode,
              ownerId: uid,
              ownerName: activeDisplayName,
              createdAt: serverTimestamp(),
            });
          }
        } catch (err) {
          reportFirestoreError(err, OperationType.WRITE, `referralCodes/${activeReferralCode}`);
          return;
        }

        if (cancelled) return;

        // 2. Ensure active ads catalog is seeded if empty
        const activeAdsQuery = query(
          collection(db, 'ads'),
          where('status', '==', 'active')
        );
        let adsSnap;
        try {
          adsSnap = await getDocs(activeAdsQuery);
        } catch (err) {
          reportFirestoreError(err, OperationType.LIST, 'ads');
          return;
        }

        if (cancelled) return;

        if (adsSnap.empty) {
          const seedBatch = writeBatch(db);
          for (const seed of INITIAL_VIDEOS) {
            const seedRef = doc(db, 'ads', seed.id);
            seedBatch.set(seedRef, {
              ownerId: uid,
              title: seed.title.slice(0, MAX_TITLE_LEN),
              brandName: seed.brandName.slice(0, MAX_BRAND_LEN),
              brandHandle: sanitizeUsername(seed.brandHandle, '@brand'),
              description: seed.description.slice(0, MAX_DESC_LEN),
              videoUrl: sanitizeHttpUrl(seed.videoUrl, INITIAL_VIDEOS[0].videoUrl),
              ctaLabel: seed.ctaLabel.slice(0, MAX_CTA_LABEL_LEN),
              ctaUrl: sanitizeHttpUrl(seed.ctaUrl, 'https://moneyshow.id'),
              targetAudience: seed.targetAudience.slice(0, MAX_AUDIENCE_LEN),
              budgetIdr: Math.max(15_000, Math.round(seed.budgetIdr)),
              remainingBudgetIdr: Math.max(0, Math.round(seed.remainingBudgetIdr)),
              rewardPerViewIdr: Math.max(50, Math.min(1000, Math.round(seed.rewardPerViewIdr))),
              targetViewers: Math.max(1, Math.round(seed.targetViewers)),
              viewsCount: Math.max(0, Math.round(seed.viewsCount)),
              likesCount: Math.max(0, Math.round(seed.likesCount)),
              sharesCount: Math.max(0, Math.round(seed.sharesCount)),
              commentsCount: 0,
              status: 'active',
              isSeed: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          try {
            await seedBatch.commit();
          } catch (err) {
            reportFirestoreError(err, OperationType.WRITE, 'ads');
            return;
          }
        } else {
          const existingAdIds = new Set(adsSnap.docs.map((d) => d.id));
          const pendingLocalAds = localState.videos.filter(
            (v) => v.isUserCreated && !existingAdIds.has(v.id)
          );
          if (pendingLocalAds.length > 0) {
            const migrateBatch = writeBatch(db);
            for (const ad of pendingLocalAds) {
              const budget = Math.max(15_000, Math.round(ad.budgetIdr));
              const reward = Math.max(50, Math.min(1000, Math.round(ad.rewardPerViewIdr)));
              const pool = Math.round(budget * 0.7);
              const adRef = doc(db, 'ads', ad.id);
              migrateBatch.set(adRef, {
                ownerId: uid,
                title: sanitizeName(ad.title, 'Kampanye Money Show').slice(0, MAX_TITLE_LEN),
                brandName: sanitizeName(ad.brandName, 'Brand Money Show').slice(0, MAX_BRAND_LEN),
                brandHandle: sanitizeBrandHandle(ad.brandName),
                description: (ad.description || 'Kampanye aktif di Money Show.')
                  .trim()
                  .slice(0, MAX_DESC_LEN),
                videoUrl: sanitizeHttpUrl(ad.videoUrl, INITIAL_VIDEOS[0].videoUrl),
                ctaLabel: (ad.ctaLabel || 'Lihat Penawaran').trim().slice(0, MAX_CTA_LABEL_LEN),
                ctaUrl: sanitizeHttpUrl(ad.ctaUrl, 'https://moneyshow.id'),
                targetAudience: (ad.targetAudience || 'Semua Usia').slice(0, MAX_AUDIENCE_LEN),
                budgetIdr: budget,
                remainingBudgetIdr: Math.min(budget, pool),
                rewardPerViewIdr: reward,
                targetViewers: Math.max(1, Math.floor(pool / reward)),
                viewsCount: 0,
                likesCount: 0,
                sharesCount: 0,
                commentsCount: 0,
                status: 'active',
                isSeed: false,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
            try {
              await migrateBatch.commit();
            } catch (err) {
              reportFirestoreError(err, OperationType.WRITE, 'ads');
              return;
            }
          }
        }

        if (cancelled) return;

        // 3. Attach real-time onSnapshot listeners
        unsubscribers.push(
          onSnapshot(
            userRef,
            (snap) => {
              if (!snap.exists()) return;
              const d = snap.data();
              setCloudAccount({
                balanceIdr: typeof d.balanceIdr === 'number' ? d.balanceIdr : 0,
                totalEarnedIdr: typeof d.totalEarnedIdr === 'number' ? d.totalEarnedIdr : 0,
                totalWithdrawnIdr:
                  typeof d.totalWithdrawnIdr === 'number' ? d.totalWithdrawnIdr : 0,
                totalVideosWatched:
                  typeof d.totalVideosWatched === 'number' ? d.totalVideosWatched : 0,
                watchStreakCount:
                  typeof d.watchStreakCount === 'number' ? d.watchStreakCount : 0,
                profile: {
                  name: typeof d.name === 'string' ? d.name : 'Pengguna Money Show',
                  username: typeof d.username === 'string' ? d.username : '@pengguna',
                  role: d.role === 'advertiser' ? 'advertiser' : 'viewer',
                  joinedAt: toMillis(d.createdAt),
                  referralCode:
                    typeof d.referralCode === 'string' && d.referralCode
                      ? d.referralCode
                      : activeReferralCode,
                  referredBy:
                    typeof d.referredBy === 'string' && d.referredBy ? d.referredBy : 'none',
                  referralCount: typeof d.referralCount === 'number' ? d.referralCount : 0,
                },
              });
              setIsCloudLoading(false);
            },
            (error) => {
              reportFirestoreError(error, OperationType.GET, `users/${uid}`);
            }
          )
        );

        const claimsQuery = query(
          collection(db, 'users', uid, 'claims'),
          where('userId', '==', uid)
        );
        unsubscribers.push(
          onSnapshot(
            claimsQuery,
            (snap) => {
              setCloudClaimedIds(snap.docs.map((docSnap) => docSnap.id));
            },
            (error) => {
              reportFirestoreError(error, OperationType.LIST, `users/${uid}/claims`);
            }
          )
        );

        const earningsQuery = query(
          collection(db, 'users', uid, 'earnings'),
          where('userId', '==', uid)
        );
        unsubscribers.push(
          onSnapshot(
            earningsQuery,
            (snap) => {
              const items: EarningRecord[] = snap.docs
                .map((docSnap) => {
                  const d = docSnap.data();
                  return {
                    id: docSnap.id,
                    videoId: String(d.videoId || ''),
                    videoTitle: String(d.videoTitle || ''),
                    brandName: String(d.brandName || ''),
                    amountIdr: typeof d.amountIdr === 'number' ? d.amountIdr : 0,
                    watchedAt: toMillis(d.watchedAt),
                  };
                })
                .sort((a, b) => b.watchedAt - a.watchedAt);
              setCloudEarnings(items);
            },
            (error) => {
              reportFirestoreError(error, OperationType.LIST, `users/${uid}/earnings`);
            }
          )
        );

        const withdrawalsQuery = query(
          collection(db, 'users', uid, 'withdrawals'),
          where('userId', '==', uid)
        );
        unsubscribers.push(
          onSnapshot(
            withdrawalsQuery,
            (snap) => {
              const items: WithdrawRecord[] = snap.docs
                .map((docSnap) => {
                  const d = docSnap.data();
                  const provider =
                    d.provider === 'OVO' || d.provider === 'GoPay' ? d.provider : 'DANA';
                  return {
                    id: docSnap.id,
                    provider,
                    accountNumber: String(d.accountNumber || ''),
                    amountIdr: typeof d.amountIdr === 'number' ? d.amountIdr : 0,
                    status: 'Berhasil' as const,
                    createdAt: toMillis(d.createdAt),
                  };
                })
                .sort((a, b) => b.createdAt - a.createdAt);
              setCloudWithdrawals(items);
            },
            (error) => {
              reportFirestoreError(error, OperationType.LIST, `users/${uid}/withdrawals`);
            }
          )
        );

        const referralsQuery = query(
          collection(db, 'referrals'),
          where('referrerId', '==', uid)
        );
        unsubscribers.push(
          onSnapshot(
            referralsQuery,
            (snap) => {
              const items: ReferralRecord[] = snap.docs
                .map((docSnap) => {
                  const d = docSnap.data();
                  return {
                    id: docSnap.id,
                    referrerId: String(d.referrerId || ''),
                    referrerCode: String(d.referrerCode || ''),
                    referredUserId: String(d.referredUserId || ''),
                    referredName: String(d.referredName || 'Teman Money Show'),
                    referrerBonusIdr:
                      typeof d.referrerBonusIdr === 'number'
                        ? d.referrerBonusIdr
                        : REFERRER_BONUS_IDR,
                    referredBonusIdr:
                      typeof d.referredBonusIdr === 'number'
                        ? d.referredBonusIdr
                        : REFERRED_BONUS_IDR,
                    referrerClaimed: Boolean(d.referrerClaimed),
                    createdAt: toMillis(d.createdAt),
                  };
                })
                .sort((a, b) => b.createdAt - a.createdAt);
              setCloudReferrals(items);
            },
            (error) => {
              reportFirestoreError(error, OperationType.LIST, 'referrals');
            }
          )
        );

        const myReferralRef = doc(db, 'referrals', uid);
        unsubscribers.push(
          onSnapshot(
            myReferralRef,
            (snap) => {
              if (!snap.exists()) {
                setMyReferralBonusRecord(null);
                return;
              }
              const d = snap.data();
              setMyReferralBonusRecord({
                id: snap.id,
                referrerId: String(d.referrerId || ''),
                referrerCode: String(d.referrerCode || ''),
                referredUserId: String(d.referredUserId || ''),
                referredName: String(d.referredName || ''),
                referrerBonusIdr:
                  typeof d.referrerBonusIdr === 'number'
                    ? d.referrerBonusIdr
                    : REFERRER_BONUS_IDR,
                referredBonusIdr:
                  typeof d.referredBonusIdr === 'number'
                    ? d.referredBonusIdr
                    : REFERRED_BONUS_IDR,
                referrerClaimed: Boolean(d.referrerClaimed),
                createdAt: toMillis(d.createdAt),
              });
            },
            (error) => {
              reportFirestoreError(error, OperationType.GET, `referrals/${uid}`);
            }
          )
        );

        unsubscribers.push(
          onSnapshot(
            activeAdsQuery,
            (snap) => {
              const adsList: VideoAd[] = snap.docs
                .map((docSnap) => {
                  const d = docSnap.data();
                  const isSeed = Boolean(d.isSeed);
                  return {
                    id: docSnap.id,
                    ownerId: String(d.ownerId || ''),
                    title: String(d.title || ''),
                    brandName: String(d.brandName || ''),
                    brandHandle: String(d.brandHandle || '@brand'),
                    description: String(d.description || ''),
                    videoUrl: String(d.videoUrl || ''),
                    ctaLabel: String(d.ctaLabel || 'Lihat Penawaran'),
                    ctaUrl: String(d.ctaUrl || 'https://moneyshow.id'),
                    targetAudience: String(d.targetAudience || ''),
                    budgetIdr: typeof d.budgetIdr === 'number' ? d.budgetIdr : 0,
                    remainingBudgetIdr:
                      typeof d.remainingBudgetIdr === 'number' ? d.remainingBudgetIdr : 0,
                    rewardPerViewIdr:
                      typeof d.rewardPerViewIdr === 'number' ? d.rewardPerViewIdr : 150,
                    targetViewers: typeof d.targetViewers === 'number' ? d.targetViewers : 1,
                    viewsCount: typeof d.viewsCount === 'number' ? d.viewsCount : 0,
                    likesCount: typeof d.likesCount === 'number' ? d.likesCount : 0,
                    sharesCount: typeof d.sharesCount === 'number' ? d.sharesCount : 0,
                    commentsCount: typeof d.commentsCount === 'number' ? d.commentsCount : 0,
                    isLiked: false,
                    isUserCreated: !isSeed && d.ownerId === uid,
                    comments: [],
                    createdAt: toMillis(d.createdAt),
                  };
                })
                .sort((a, b) => {
                  if (Boolean(a.isUserCreated) !== Boolean(b.isUserCreated)) {
                    return a.isUserCreated ? -1 : 1;
                  }
                  return b.createdAt - a.createdAt;
                });

              setCloudAds(adsList);

              void Promise.all(
                adsList.map(async (ad) => {
                  try {
                    const likeSnap = await getDoc(doc(db, 'ads', ad.id, 'likes', uid));
                    return [ad.id, likeSnap.exists()] as const;
                  } catch {
                    return [ad.id, false] as const;
                  }
                })
              ).then((entries) => {
                if (cancelled) return;
                setLikedAdIds(Object.fromEntries(entries));
              });
            },
            (error) => {
              reportFirestoreError(error, OperationType.LIST, 'ads');
            }
          )
        );
      } catch (err) {
        if (!cancelled) {
          setIsCloudLoading(false);
          reportFirestoreError(err, OperationType.GET, `users/${uid}`);
        }
      }
    };

    void startSync();

    return () => {
      cancelled = true;
      unsubscribers.forEach((unsub) => unsub());
    };
    // Intentionally run once per authenticated session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, authUser?.uid]);

  // Automatically claim pending referrer bonuses one at a time when invited friends redeem
  useEffect(() => {
    if (!authReady || !authUser || !cloudAccount) return;
    const unclaimed = cloudReferrals.find(
      (r) => !r.referrerClaimed && !claimingReferralRef.current.has(r.id)
    );
    if (!unclaimed) return;

    const uid = authUser.uid;
    claimingReferralRef.current.add(unclaimed.id);

    const batch = writeBatch(db);
    batch.update(doc(db, 'referrals', unclaimed.id), {
      referrerClaimed: true,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid), {
      balanceIdr: cloudAccount.balanceIdr + unclaimed.referrerBonusIdr,
      totalEarnedIdr: cloudAccount.totalEarnedIdr + unclaimed.referrerBonusIdr,
      referralCount: cloudAccount.profile.referralCount + 1,
      lastClaimedReferralId: unclaimed.id,
      updatedAt: serverTimestamp(),
    });

    void batch
      .commit()
      .then(() => {
        setReferralBanner(
          `Teman Anda (${unclaimed.referredName}) bergabung! +Rp ${unclaimed.referrerBonusIdr.toLocaleString('id-ID')} masuk ke saldo.`
        );
      })
      .catch((err) => {
        reportFirestoreError(err, OperationType.WRITE, `referrals/${unclaimed.id}`);
      })
      .finally(() => {
        claimingReferralRef.current.delete(unclaimed.id);
      });
  }, [authReady, authUser, cloudAccount, cloudReferrals, reportFirestoreError]);

  // Listen to real-time comments for the active or opened ad
  useEffect(() => {
    if (!authReady || !authUser || !activeCommentsAdId) return;

    const commentsQuery = query(
      collection(db, 'ads', activeCommentsAdId, 'comments'),
      where('adId', '==', activeCommentsAdId)
    );

    const unsubscribe = onSnapshot(
      commentsQuery,
      (snap) => {
        const list: VideoComment[] = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              author: String(d.authorName || 'Penonton'),
              text: String(d.text || ''),
              createdAt: toMillis(d.createdAt),
            };
          })
          .sort((a, b) => b.createdAt - a.createdAt);

        setCommentsByAd((prev) => ({
          ...prev,
          [activeCommentsAdId]: list,
        }));
      },
      (error) => {
        reportFirestoreError(
          error,
          OperationType.LIST,
          `ads/${activeCommentsAdId}/comments`
        );
      }
    );

    return () => unsubscribe();
  }, [authReady, authUser, activeCommentsAdId, reportFirestoreError]);

  const isCloudSynced = Boolean(authReady && authUser && cloudAccount);

  // Merge referral bonus records into Wallet earning history so every Rp bonus is visible
  const mergedCloudEarnings: EarningRecord[] = useMemo(() => {
    const referrerBonusItems: EarningRecord[] = cloudReferrals
      .filter((r) => r.referrerClaimed)
      .map((r) => ({
        id: `ref-bonus-${r.id}`,
        videoId: r.referrerCode,
        videoTitle: `Bonus Referral: ${r.referredName}`,
        brandName: 'Program Referral Money Show',
        amountIdr: r.referrerBonusIdr,
        watchedAt: r.createdAt,
      }));

    const invitedBonusItems: EarningRecord[] = myReferralBonusRecord
      ? [
          {
            id: `ref-welcome-${myReferralBonusRecord.id}`,
            videoId: myReferralBonusRecord.referrerCode,
            videoTitle: `Bonus Undangan (${myReferralBonusRecord.referrerCode})`,
            brandName: 'Program Referral Money Show',
            amountIdr: myReferralBonusRecord.referredBonusIdr,
            watchedAt: myReferralBonusRecord.createdAt,
          },
        ]
      : [];

    return [...cloudEarnings, ...referrerBonusItems, ...invitedBonusItems].sort(
      (a, b) => b.watchedAt - a.watchedAt
    );
  }, [cloudEarnings, cloudReferrals, myReferralBonusRecord]);

  // Merge cloud state cleanly for UI consumption
  const state: MoneyShowState = useMemo(() => {
    if (!authUser || !cloudAccount) {
      return localState;
    }

    const mergedVideos: VideoAd[] = (cloudAds.length > 0 ? cloudAds : INITIAL_VIDEOS).map(
      (ad) => ({
        ...ad,
        isLiked: Boolean(likedAdIds[ad.id]),
        comments: commentsByAd[ad.id] || [],
      })
    );

    return {
      balanceIdr: cloudAccount.balanceIdr,
      totalEarnedIdr: cloudAccount.totalEarnedIdr,
      totalWithdrawnIdr: cloudAccount.totalWithdrawnIdr,
      totalVideosWatched: cloudAccount.totalVideosWatched,
      watchStreakCount: cloudAccount.watchStreakCount,
      claimedVideoIds: cloudClaimedIds,
      videos: mergedVideos,
      earningHistory: mergedCloudEarnings,
      withdrawHistory: cloudWithdrawals,
      referrals: cloudReferrals,
      profile: cloudAccount.profile,
    };
  }, [
    authUser,
    cloudAccount,
    cloudAds,
    cloudClaimedIds,
    cloudReferrals,
    cloudWithdrawals,
    commentsByAd,
    likedAdIds,
    localState,
    mergedCloudEarnings,
  ]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error: unknown) {
      const code =
        error && typeof error === 'object' && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Login Google dibatalkan. Anda masih dapat mencoba lagi kapan saja.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Popup login diblokir browser. Izinkan popup untuk melanjutkan login Google.');
      } else {
        setAuthError('Gagal masuk dengan akun Google. Silakan coba beberapa saat lagi.');
      }
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOutGoogle = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const redeemReferralCode = useCallback(
    async (rawCode: string): Promise<{ ok: boolean; message: string }> => {
      const code = sanitizeReferralCode(rawCode);
      if (code.length < 4) {
        return {
          ok: false,
          message: 'Masukkan kode referral yang valid (minimal 4 karakter).',
        };
      }

      if (state.profile.referredBy !== 'none') {
        return {
          ok: false,
          message: 'Akun Anda sudah pernah menggunakan kode referral.',
        };
      }

      if (code === state.profile.referralCode) {
        return {
          ok: false,
          message: 'Anda tidak dapat menggunakan kode referral milik sendiri.',
        };
      }

      if (authUser && cloudAccount) {
        const uid = authUser.uid;
        let codeSnap;
        try {
          codeSnap = await getDoc(doc(db, 'referralCodes', code));
        } catch (err) {
          reportFirestoreError(err, OperationType.GET, `referralCodes/${code}`);
          return { ok: false, message: 'Gagal memverifikasi kode referral.' };
        }

        if (!codeSnap.exists()) {
          return {
            ok: false,
            message: 'Kode referral tidak ditemukan. Pastikan kode dari teman Anda benar.',
          };
        }

        const codeData = codeSnap.data();
        const ownerId = String(codeData.ownerId || '');
        if (!ownerId || ownerId === uid) {
          return {
            ok: false,
            message: 'Anda tidak dapat menggunakan kode referral milik sendiri.',
          };
        }

        const batch = writeBatch(db);
        batch.set(doc(db, 'referrals', uid), {
          referralId: uid,
          referrerId: ownerId,
          referrerCode: code,
          referredUserId: uid,
          referredName: sanitizeName(cloudAccount.profile.name, 'Teman Money Show').slice(
            0,
            MAX_NAME_LEN
          ),
          referrerBonusIdr: REFERRER_BONUS_IDR,
          referredBonusIdr: REFERRED_BONUS_IDR,
          referrerClaimed: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'users', uid), {
          balanceIdr: cloudAccount.balanceIdr + REFERRED_BONUS_IDR,
          totalEarnedIdr: cloudAccount.totalEarnedIdr + REFERRED_BONUS_IDR,
          referredBy: ownerId,
          updatedAt: serverTimestamp(),
        });

        try {
          await batch.commit();
        } catch (err) {
          reportFirestoreError(err, OperationType.WRITE, `referrals/${uid}`);
          return { ok: false, message: 'Gagal mengklaim bonus referral.' };
        }

        setPendingReferralCode(null);
        try {
          window.localStorage.removeItem(PENDING_REF_KEY);
        } catch {
          // ignore
        }
        return {
          ok: true,
          message: `Kode ${code} berhasil diklaim! +Rp ${REFERRED_BONUS_IDR.toLocaleString('id-ID')} masuk ke saldo Anda.`,
        };
      }

      // Local mode fallback
      const now = Date.now();
      setLocalState((prev) => {
        if (prev.profile.referredBy !== 'none') return prev;
        return {
          ...prev,
          balanceIdr: prev.balanceIdr + REFERRED_BONUS_IDR,
          totalEarnedIdr: prev.totalEarnedIdr + REFERRED_BONUS_IDR,
          profile: {
            ...prev.profile,
            referredBy: code,
          },
          earningHistory: [
            {
              id: `ref-local-${now}`,
              videoId: code,
              videoTitle: `Bonus Undangan (${code})`,
              brandName: 'Program Referral Money Show',
              amountIdr: REFERRED_BONUS_IDR,
              watchedAt: now,
            },
            ...prev.earningHistory,
          ],
        };
      });

      setPendingReferralCode(null);
      try {
        window.localStorage.removeItem(PENDING_REF_KEY);
      } catch {
        // ignore
      }
      return {
        ok: true,
        message: `Kode ${code} diterapkan! +Rp ${REFERRED_BONUS_IDR.toLocaleString('id-ID')} masuk ke saldo Anda.`,
      };
    },
    [authUser, cloudAccount, reportFirestoreError, state.profile.referralCode, state.profile.referredBy]
  );

  // Auto-apply pending ?ref=CODE link when user signs into Cloud
  useEffect(() => {
    if (!authReady || !authUser || !cloudAccount || !pendingReferralCode) return;
    if (cloudAccount.profile.referredBy !== 'none') {
      setPendingReferralCode(null);
      try {
        window.localStorage.removeItem(PENDING_REF_KEY);
      } catch {
        // ignore
      }
      return;
    }
    if (pendingReferralCode === cloudAccount.profile.referralCode) {
      setPendingReferralCode(null);
      return;
    }
    if (autoRedeemedCodeRef.current === pendingReferralCode) return;

    autoRedeemedCodeRef.current = pendingReferralCode;
    void redeemReferralCode(pendingReferralCode).then((res) => {
      if (res.ok) {
        setReferralBanner(res.message);
      }
    });
  }, [authReady, authUser, cloudAccount, pendingReferralCode, redeemReferralCode]);

  const claimVideoReward = useCallback(
    (videoId: string, resetStreak = false): number => {
      if (state.claimedVideoIds.includes(videoId)) return 0;
      if (pendingClaimsRef.current.has(videoId)) return 0;

      const targetVideo = state.videos.find((v) => v.id === videoId);
      if (!targetVideo) return 0;

      const earnedAmount = targetVideo.rewardPerViewIdr;

      if (authUser && cloudAccount) {
        pendingClaimsRef.current.add(videoId);
        const uid = authUser.uid;
        const earnId = `earn-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const nextStreak = resetStreak ? 0 : cloudAccount.watchStreakCount + 1;

        const batch = writeBatch(db);
        batch.set(doc(db, 'users', uid, 'claims', videoId), {
          userId: uid,
          videoId,
          amountIdr: earnedAmount,
          claimedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'users', uid, 'earnings', earnId), {
          userId: uid,
          videoId,
          videoTitle: sanitizeName(targetVideo.title, 'Video Iklan').slice(0, MAX_TITLE_LEN),
          brandName: sanitizeName(targetVideo.brandName, 'Pengiklan').slice(0, MAX_BRAND_LEN),
          amountIdr: earnedAmount,
          watchedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'users', uid), {
          balanceIdr: cloudAccount.balanceIdr + earnedAmount,
          totalEarnedIdr: cloudAccount.totalEarnedIdr + earnedAmount,
          totalVideosWatched: cloudAccount.totalVideosWatched + 1,
          watchStreakCount: nextStreak,
          lastClaimedVideoId: videoId,
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'ads', videoId), {
          viewsCount: targetVideo.viewsCount + 1,
          remainingBudgetIdr: Math.max(0, targetVideo.remainingBudgetIdr - earnedAmount),
          updatedAt: serverTimestamp(),
        });

        void batch
          .commit()
          .catch((err) => {
            reportFirestoreError(err, OperationType.WRITE, `users/${uid}/claims/${videoId}`);
          })
          .finally(() => {
            pendingClaimsRef.current.delete(videoId);
          });

        return earnedAmount;
      }

      const now = Date.now();
      setLocalState((prev) => {
        if (prev.claimedVideoIds.includes(videoId)) return prev;
        const target = prev.videos.find((v) => v.id === videoId);
        if (!target) return prev;
        const reward = target.rewardPerViewIdr;
        return {
          ...prev,
          balanceIdr: prev.balanceIdr + reward,
          totalEarnedIdr: prev.totalEarnedIdr + reward,
          totalVideosWatched: prev.totalVideosWatched + 1,
          watchStreakCount: resetStreak ? 0 : prev.watchStreakCount + 1,
          claimedVideoIds: [...prev.claimedVideoIds, videoId],
          videos: prev.videos.map((v) =>
            v.id === videoId
              ? {
                  ...v,
                  viewsCount: v.viewsCount + 1,
                  remainingBudgetIdr: Math.max(0, v.remainingBudgetIdr - reward),
                }
              : v
          ),
          earningHistory: [
            {
              id: `earn-${now}-${Math.random().toString(36).slice(2, 6)}`,
              videoId: target.id,
              videoTitle: target.title,
              brandName: target.brandName,
              amountIdr: reward,
              watchedAt: now,
            },
            ...prev.earningHistory,
          ],
        };
      });

      return earnedAmount;
    },
    [authUser, cloudAccount, reportFirestoreError, state.claimedVideoIds, state.videos]
  );

  const toggleLike = useCallback(
    (videoId: string) => {
      if (authUser && cloudAccount) {
        const uid = authUser.uid;
        const target = cloudAds.find((v) => v.id === videoId);
        if (!target) return;
        const currentlyLiked = Boolean(likedAdIds[videoId]);
        const nextLiked = !currentlyLiked;

        setLikedAdIds((prev) => ({ ...prev, [videoId]: nextLiked }));

        const batch = writeBatch(db);
        const likeRef = doc(db, 'ads', videoId, 'likes', uid);
        const adRef = doc(db, 'ads', videoId);

        if (nextLiked) {
          batch.set(likeRef, {
            userId: uid,
            adId: videoId,
            createdAt: serverTimestamp(),
          });
          batch.update(adRef, {
            likesCount: target.likesCount + 1,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.delete(likeRef);
          batch.update(adRef, {
            likesCount: Math.max(0, target.likesCount - 1),
            updatedAt: serverTimestamp(),
          });
        }

        void batch.commit().catch((err) => {
          setLikedAdIds((prev) => ({ ...prev, [videoId]: currentlyLiked }));
          reportFirestoreError(err, OperationType.WRITE, `ads/${videoId}/likes/${uid}`);
        });
        return;
      }

      setLocalState((prev) => ({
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
    },
    [authUser, cloudAccount, cloudAds, likedAdIds, reportFirestoreError]
  );

  const addComment = useCallback(
    (videoId: string, text: string) => {
      const trimmed = text.trim().slice(0, MAX_COMMENT_LEN);
      if (!trimmed) return;

      if (authUser && cloudAccount) {
        const target = cloudAds.find((v) => v.id === videoId);
        if (!target) return;
        const commentId = `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const currentCount =
          typeof target.commentsCount === 'number'
            ? target.commentsCount
            : target.comments.length;

        const batch = writeBatch(db);
        batch.set(doc(db, 'ads', videoId, 'comments', commentId), {
          adId: videoId,
          authorId: authUser.uid,
          authorName: sanitizeName(cloudAccount.profile.name, 'Penonton').slice(0, MAX_NAME_LEN),
          text: trimmed,
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'ads', videoId), {
          commentsCount: currentCount + 1,
          updatedAt: serverTimestamp(),
        });

        void batch.commit().catch((err) => {
          reportFirestoreError(
            err,
            OperationType.CREATE,
            `ads/${videoId}/comments/${commentId}`
          );
        });
        return;
      }

      setLocalState((prev) => ({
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
    },
    [authUser, cloudAccount, cloudAds, reportFirestoreError]
  );

  const incrementShare = useCallback(
    (videoId: string) => {
      if (authUser && cloudAccount) {
        const target = cloudAds.find((v) => v.id === videoId);
        if (!target) return;
        void updateDoc(doc(db, 'ads', videoId), {
          sharesCount: target.sharesCount + 1,
          updatedAt: serverTimestamp(),
        }).catch((err) => {
          reportFirestoreError(err, OperationType.UPDATE, `ads/${videoId}`);
        });
        return;
      }

      setLocalState((prev) => ({
        ...prev,
        videos: prev.videos.map((v) =>
          v.id === videoId ? { ...v, sharesCount: v.sharesCount + 1 } : v
        ),
      }));
    },
    [authUser, cloudAccount, cloudAds, reportFirestoreError]
  );

  const createCampaign = useCallback(
    (input: CreateCampaignInput): VideoAd => {
      const now = Date.now();
      const adId = `ad-user-${now}`;
      const cleanTitle = sanitizeName(input.title, 'Kampanye Money Show').slice(0, MAX_TITLE_LEN);
      const cleanBrand = sanitizeName(input.brandName, 'Pengiklan Money Show').slice(
        0,
        MAX_BRAND_LEN
      );
      const brandHandle = sanitizeBrandHandle(cleanBrand);
      const cleanDesc = (
        input.description.trim() || `Kampanye resmi untuk segmen ${input.targetAudience}.`
      ).slice(0, MAX_DESC_LEN);
      const cleanVideoUrl = sanitizeHttpUrl(input.videoUrl, INITIAL_VIDEOS[0].videoUrl);
      const cleanCtaLabel = (input.ctaLabel.trim() || 'Lihat Penawaran')
        .slice(0, MAX_CTA_LABEL_LEN);
      const cleanCtaUrl = sanitizeHttpUrl(input.ctaUrl, 'https://moneyshow.id');
      const cleanAudience = (input.targetAudience.trim() || 'Semua Usia').slice(
        0,
        MAX_AUDIENCE_LEN
      );

      const budgetIdr = Math.max(15_000, Math.round(input.budgetIdr));
      const rewardPerViewIdr = Math.max(50, Math.min(1000, Math.round(input.rewardPerViewIdr)));
      const viewerPoolIdr = Math.round(budgetIdr * 0.7);
      const targetViewers = Math.max(1, Math.floor(viewerPoolIdr / rewardPerViewIdr));

      const newAd: VideoAd = {
        id: adId,
        ownerId: authUser?.uid,
        title: cleanTitle,
        brandName: cleanBrand,
        brandHandle,
        description: cleanDesc,
        videoUrl: cleanVideoUrl,
        ctaLabel: cleanCtaLabel,
        ctaUrl: cleanCtaUrl,
        targetAudience: cleanAudience,
        budgetIdr,
        remainingBudgetIdr: viewerPoolIdr,
        rewardPerViewIdr,
        targetViewers,
        viewsCount: 0,
        likesCount: 0,
        sharesCount: 0,
        commentsCount: 0,
        isLiked: false,
        isUserCreated: true,
        comments: [],
        createdAt: now,
      };

      if (authUser && cloudAccount) {
        void setDoc(doc(db, 'ads', adId), {
          ownerId: authUser.uid,
          title: cleanTitle,
          brandName: cleanBrand,
          brandHandle,
          description: cleanDesc,
          videoUrl: cleanVideoUrl,
          ctaLabel: cleanCtaLabel,
          ctaUrl: cleanCtaUrl,
          targetAudience: cleanAudience,
          budgetIdr,
          remainingBudgetIdr: viewerPoolIdr,
          rewardPerViewIdr,
          targetViewers,
          viewsCount: 0,
          likesCount: 0,
          sharesCount: 0,
          commentsCount: 0,
          status: 'active',
          isSeed: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((err) => {
          reportFirestoreError(err, OperationType.CREATE, `ads/${adId}`);
        });

        return newAd;
      }

      setLocalState((prev) => ({
        ...prev,
        videos: [newAd, ...prev.videos],
      }));

      return newAd;
    },
    [authUser, cloudAccount, reportFirestoreError]
  );

  const submitWithdraw = useCallback(
    (
      provider: EWalletProvider,
      accountNumber: string,
      amountIdr: number
    ): { ok: boolean; message: string } => {
      const cleanNumber = accountNumber.replace(/[^0-9]/g, '').slice(0, 16);
      const roundedAmount = Math.round(amountIdr);

      if (roundedAmount < 10_000) {
        return { ok: false, message: 'Minimal penarikan adalah Rp 10.000.' };
      }
      if (cleanNumber.length < 8) {
        return {
          ok: false,
          message: `Masukkan nomor ${provider} yang valid (minimal 8 digit).`,
        };
      }
      if (roundedAmount > state.balanceIdr) {
        return {
          ok: false,
          message: 'Saldo Anda belum mencukupi untuk nominal penarikan ini.',
        };
      }

      if (authUser && cloudAccount) {
        const uid = authUser.uid;
        const wdId = `wd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const batch = writeBatch(db);
        batch.set(doc(db, 'users', uid, 'withdrawals', wdId), {
          userId: uid,
          provider,
          accountNumber: cleanNumber,
          amountIdr: roundedAmount,
          status: 'Berhasil',
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'users', uid), {
          balanceIdr: cloudAccount.balanceIdr - roundedAmount,
          totalWithdrawnIdr: cloudAccount.totalWithdrawnIdr + roundedAmount,
          updatedAt: serverTimestamp(),
        });

        void batch.commit().catch((err) => {
          reportFirestoreError(err, OperationType.WRITE, `users/${uid}/withdrawals/${wdId}`);
        });

        return {
          ok: true,
          message: `Penarikan Rp ${roundedAmount.toLocaleString('id-ID')} ke ${provider} berhasil diproses ke akun cloud Anda.`,
        };
      }

      const now = Date.now();
      setLocalState((prev) => {
        if (roundedAmount > prev.balanceIdr) return prev;
        return {
          ...prev,
          balanceIdr: prev.balanceIdr - roundedAmount,
          totalWithdrawnIdr: prev.totalWithdrawnIdr + roundedAmount,
          withdrawHistory: [
            {
              id: `wd-${now}`,
              provider,
              accountNumber: cleanNumber,
              amountIdr: roundedAmount,
              status: 'Berhasil',
              createdAt: now,
            },
            ...prev.withdrawHistory,
          ],
        };
      });

      return {
        ok: true,
        message: `Penarikan Rp ${roundedAmount.toLocaleString('id-ID')} ke ${provider} berhasil diproses.`,
      };
    },
    [authUser, cloudAccount, reportFirestoreError, state.balanceIdr]
  );

  const switchRole = useCallback(
    (role: UserRole) => {
      if (authUser && cloudAccount) {
        const uid = authUser.uid;
        void updateDoc(doc(db, 'users', uid), {
          role,
          updatedAt: serverTimestamp(),
        }).catch((err) => {
          reportFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
        });
        return;
      }

      setLocalState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          role,
        },
      }));
    },
    [authUser, cloudAccount, reportFirestoreError]
  );

  const updateProfileInfo = useCallback(
    (name: string, username: string) => {
      const cleanName = sanitizeName(name, '');
      if (cleanName.length < 2) return;
      const cleanUser = sanitizeUsername(username, state.profile.username);

      if (authUser && cloudAccount) {
        const uid = authUser.uid;
        void updateDoc(doc(db, 'users', uid), {
          name: cleanName,
          username: cleanUser,
          updatedAt: serverTimestamp(),
        }).catch((err) => {
          reportFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
        });
        return;
      }

      setLocalState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          name: cleanName,
          username: cleanUser,
        },
      }));
    },
    [authUser, cloudAccount, reportFirestoreError, state.profile.username]
  );

  const resetDemoData = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(PENDING_REF_KEY);
    } catch {
      // Ignore storage errors
    }
    setLocalState(INITIAL_STATE);
  }, []);

  const dismissReferralBanner = useCallback(() => {
    setReferralBanner(null);
  }, []);

  return {
    state,
    authUser,
    authReady,
    isCloudSynced,
    isCloudLoading,
    isSigningIn,
    authError,
    pendingReferralCode,
    referralBanner,
    dismissReferralBanner,
    signInWithGoogle,
    signOutGoogle,
    redeemReferralCode,
    setActiveCommentsAdId,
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
