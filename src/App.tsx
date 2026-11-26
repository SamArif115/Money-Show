import { useMemo, useState } from 'react';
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
      <DesktopSideNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        balanceIdr={state.balanceIdr}
        role={state.profile.role}
        unclaimedCount={unclaimedCount}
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
          />
        )}

        {activeTab === 'advertiser' && (
          <AdvertiserDashboard
            videos={state.videos}
            brandDefaultName={state.profile.name}
            userRole={state.profile.role}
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
