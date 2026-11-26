import { useEffect, useMemo, useState } from 'react';
import { AdvertiserDashboard } from './components/AdvertiserDashboard';
import { DesktopSideNav, MobileBottomNav } from './components/BottomNav';
import { ProfileView } from './components/ProfileView';
import { VideoFeed } from './components/VideoFeed';
import { WalletView } from './components/WalletView';
import { useMoneyShowStore } from './hooks/useMoneyShowStore';
import type { TabId } from './types/moneyShow';

export default function App() {
  const {
    state,
    authUser,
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
  } = useMoneyShowStore();

  const [activeTab, setActiveTab] = useState<TabId>('feed');

  useEffect(() => {
    if (!referralBanner) return;
    const timer = window.setTimeout(dismissReferralBanner, 5000);
    return () => window.clearTimeout(timer);
  }, [referralBanner, dismissReferralBanner]);

  const unclaimedCount = useMemo(
    () =>
      state.videos.filter((v) => !state.claimedVideoIds.includes(v.id)).length,
    [state.videos, state.claimedVideoIds]
  );

  const userCampaignsCount = useMemo(
    () => state.videos.filter((v) => v.isUserCreated).length,
    [state.videos]
  );

  return (
    <div
      className={`min-h-[100dvh] bg-[#070709] text-zinc-100 flex flex-col lg:flex-row ${
        activeTab === 'feed' ? 'h-[100dvh] overflow-hidden lg:h-auto lg:overflow-visible' : ''
      }`}
    >
      {referralBanner && (
        <div
          role="status"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-[#0F1E17]/95 border border-[#22FF88]/50 px-4 py-2.5 text-xs font-semibold text-[#22FF88] shadow-xl backdrop-blur-md max-w-[90vw] text-center"
        >
          {referralBanner}
        </div>
      )}

      <DesktopSideNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        balanceIdr={state.balanceIdr}
        role={state.profile.role}
        unclaimedCount={unclaimedCount}
        isCloudSynced={isCloudSynced}
        isSigningIn={isSigningIn}
        onSignInGoogle={signInWithGoogle}
      />

      <main className="flex-1 min-w-0">
        {activeTab === 'feed' && (
          <VideoFeed
            videos={state.videos}
            balanceIdr={state.balanceIdr}
            claimedVideoIds={state.claimedVideoIds}
            watchStreakCount={state.watchStreakCount}
            onClaimReward={claimVideoReward}
            onToggleLike={toggleLike}
            onAddComment={addComment}
            onShare={incrementShare}
            onNavigateTab={setActiveTab}
            onActiveVideoChange={setActiveCommentsAdId}
          />
        )}

        {activeTab === 'advertiser' && (
          <AdvertiserDashboard
            videos={state.videos}
            brandDefaultName={state.profile.name}
            userRole={state.profile.role}
            isCloudSynced={isCloudSynced}
            isSigningIn={isSigningIn}
            onSignInGoogle={signInWithGoogle}
            onCreateCampaign={createCampaign}
            onGoToFeed={() => setActiveTab('feed')}
            onSwitchToAdvertiser={() => switchRole('advertiser')}
          />
        )}

        {activeTab === 'wallet' && (
          <WalletView
            balanceIdr={state.balanceIdr}
            totalEarnedIdr={state.totalEarnedIdr}
            totalWithdrawnIdr={state.totalWithdrawnIdr}
            earningHistory={state.earningHistory}
            withdrawHistory={state.withdrawHistory}
            isCloudSynced={isCloudSynced}
            isSigningIn={isSigningIn}
            onSignInGoogle={signInWithGoogle}
            onWithdraw={submitWithdraw}
            onGoToFeed={() => setActiveTab('feed')}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            profile={state.profile}
            balanceIdr={state.balanceIdr}
            totalEarnedIdr={state.totalEarnedIdr}
            totalVideosWatched={state.totalVideosWatched}
            userCampaignsCount={userCampaignsCount}
            withdrawCount={state.withdrawHistory.length}
            referrals={state.referrals}
            pendingReferralCode={pendingReferralCode}
            isCloudSynced={isCloudSynced}
            isCloudLoading={isCloudLoading}
            isSigningIn={isSigningIn}
            authEmail={authUser?.email ?? null}
            authError={authError}
            onSignInGoogle={signInWithGoogle}
            onSignOutGoogle={signOutGoogle}
            onRedeemReferral={redeemReferralCode}
            onSwitchRole={switchRole}
            onUpdateProfile={updateProfileInfo}
            onNavigateTab={setActiveTab}
            onResetDemo={resetDemoData}
          />
        )}
      </main>

      <MobileBottomNav activeTab={activeTab} onSelectTab={setActiveTab} />
    </div>
  );
}
