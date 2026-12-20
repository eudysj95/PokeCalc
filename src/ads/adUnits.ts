// PokeCalc — AdMob ad unit IDs
// Real units from the AdMob console (publisher 9120000777283408).
//
// Development builds always use Google's test units: guaranteed fill,
// clearly labeled, and safe under Google's "use test ads during
// development" policy. Release builds (preview/production profiles,
// __DEV__ === false) use the real units.

import { TEST_BANNER_AD_UNIT_ID } from './BannerAd';
import { TEST_INTERSTITIAL_AD_UNIT_ID } from './InterstitialAd';

/** Real banner unit — AdMob console → PokeCalc → Ad units. */
const REAL_BANNER_AD_UNIT_ID = 'ca-app-pub-9120000777283408/6696951346';

/** Real interstitial unit — AdMob console → PokeCalc → Ad units. */
const REAL_INTERSTITIAL_AD_UNIT_ID = 'ca-app-pub-9120000777283408/1235549130';

export const BANNER_AD_UNIT_ID = __DEV__
  ? TEST_BANNER_AD_UNIT_ID
  : REAL_BANNER_AD_UNIT_ID;

export const INTERSTITIAL_AD_UNIT_ID =
  !__DEV__ && REAL_INTERSTITIAL_AD_UNIT_ID
    ? REAL_INTERSTITIAL_AD_UNIT_ID
    : TEST_INTERSTITIAL_AD_UNIT_ID;
