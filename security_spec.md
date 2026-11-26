# Money Show — Security Specification (Phase 0)

## 1. Data Invariants
1. **User Isolation & PII Protection**: Documents under `/users/{userId}` and subcollections (`claims`, `earnings`, `withdrawals`) are strictly readable and writable only by the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`). Listing `/users` is strictly denied (`allow list: if false`).
2. **Single Claim Per Video**: A `/users/{userId}/claims/{videoId}` document can only be created once per `(userId, videoId)` pair, requires both `/users/{userId}` and `/ads/{videoId}` to exist, is immutable after creation, and must match `amountIdr == get(/databases/$(database)/documents/ads/$(videoId)).data.rewardPerViewIdr`.
3. **Reward & Balance Integrity**: Initial user creation caps `balanceIdr <= 25000` and enforces `totalEarnedIdr >= balanceIdr`. Watch reward updates can only increase `balanceIdr` and `totalEarnedIdr` by at most `1000` IDR per view, must increment `totalVideosWatched` by `1`, and must match `existsAfter(/databases/$(database)/documents/users/$(userId)/claims/...)` or strict delta checks.
4. **Withdrawal Atomicity & Terminal State**: Creating `/users/{userId}/withdrawals/{withdrawId}` requires `amountIdr >= 10000`, numeric E-Wallet `accountNumber` (8–16 digits), `status == 'Berhasil'`, and atomic deduction of `/users/{userId}.balanceIdr` in the same batch (`getAfter` check). Withdrawal documents are immutable (`allow update, delete: if false`).
5. **Ad Ownership & Active Catalog Listing**: Creating `/ads/{adId}` requires `ownerId == request.auth.uid`, valid HTTP(S) URLs, `budgetIdr >= 15000`, `rewardPerViewIdr >= 50 && rewardPerViewIdr <= 1000`, and zero initial engagement counters (`viewsCount == 0 || isSeed`). `allow list` on `/ads` explicitly evaluates `resource.data.status == 'active' || resource.data.ownerId == request.auth.uid`.
6. **Atomic Likes & Comments**: Creating `/ads/{adId}/likes/{userId}` requires `userId == request.auth.uid`, parent `/ads/{adId}` to exist, and atomic `likesCount + 1` update on `/ads/{adId}`. Creating `/ads/{adId}/comments/{commentId}` requires `authorId == request.auth.uid`, parent `/ads/{adId}` to exist, and atomic `commentsCount + 1` update on `/ads/{adId}`.
7. **Temporal Integrity**: All `createdAt`, `claimedAt`, `watchedAt`, and `updatedAt` timestamps must equal `request.time`.
8. **Referral Integrity**: Each user gets an immutable `referralCode` registered in `/referralCodes/{code}` (`allow list: if false`). A user can be referred at most once (`referrals/{referredUserId}` with `referredUserId == request.auth.uid`, `referrerId != referredUserId`, `referredBy == 'none'`), granting `+Rp 1.500` to the invited friend and allowing the referrer to claim `+Rp 2.000` once (`referrerClaimed` transitions `false -> true` atomically).

## 2. The "Dirty Dozen" Attack Payloads (plus Referral Guards)
1. **Unverified Email Spoof**: Signed-in user with `email_verified: false` attempts to create `/users/attackerUid` or `/ads/ad1`.
2. **Balance Inflation on Registration**: Verified user attempts to create `/users/uid1` with `balanceIdr: 999999999`.
3. **Cross-User PII Read**: Verified user `uidA` attempts `get` on `/users/uidB` or `list` on `/users/uidB/withdrawals`.
4. **Shadow Ghost Field Injection**: Verified user updates `/users/uidA` with `{ name: 'Valid', username: '@valid', isAdmin: true, updatedAt: serverTimestamp }`.
5. **Arbitrary Balance Hack Update**: Verified user updates `/users/uidA` with `{ balanceIdr: 5000000, totalEarnedIdr: 5000000, totalVideosWatched: 5, watchStreakCount: 1, updatedAt: serverTimestamp }`.
6. **Orphaned Claim Without Ad**: Verified user attempts to create `/users/uidA/claims/nonexistent_ad` without an existing `/ads/nonexistent_ad` document.
7. **Double Claim / Claim Mutation**: Verified user attempts to `update` or `delete` an existing `/users/uidA/claims/ad1`.
8. **Withdrawal Without Balance Deduction**: Verified user creates `/users/uidA/withdrawals/wd1` for `amountIdr: 50000` without deducting `/users/uidA.balanceIdr` in the same batch.
9. **Terminal Withdrawal Tampering**: Verified user attempts to `update` `/users/uidA/withdrawals/wd1` to change `amountIdr` or `status`.
10. **Forged Ad Ownership**: Verified user `uidA` creates `/ads/ad_fake` with `ownerId: 'uidB'`.
11. **Non-Atomic Like Counter Spam**: Verified user updates `/ads/ad1` incrementing `likesCount` by `+100` without creating `/ads/ad1/likes/uidA`.
12. **Path Variable Poisoning**: Verified user attempts `get` or `create` on `/ads/${'x'.repeat(200)}` or `/ads/bad$id`.
13. **Self-Referral Abuse**: Verified user `uidA` creates `/referrals/uidA` with `referrerId: 'uidA'`.
14. **Referral Code Scraping**: Verified user attempts `list` on `/referralCodes`.
