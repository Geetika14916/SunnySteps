export type RewardedAdPlacement = 'HINT' | 'EXTRA_MOVES' | 'TRIPLE_REWARD';

/**
 * Clean monetization adapter interface.
 * Replace the mock resolution with Capacitor AdMob plugin calls when packaging for Play Store / App Store.
 */
export const adService = {
  async showRewarded(placement: RewardedAdPlacement): Promise<boolean> {
    console.info(`[AdService] Rewarded ad requested for: ${placement}`);
    return true;
  },
};

