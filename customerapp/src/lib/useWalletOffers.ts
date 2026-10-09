import { useEffect } from 'react';
import { useStore } from '../store/useStore';
import { WalletOffer } from './walletOffers';

// The wallet offers admin has set, refreshed whenever a payment page opens
// so a change in admin shows without restarting the app. Kept apart from
// walletOffers.ts, which the store itself imports.
export const useWalletOffers = (): WalletOffer[] => {
  const offers = useStore((state) => state.walletOffers);
  const loadPlatformSettings = useStore((state) => state.loadPlatformSettings);
  useEffect(() => {
    loadPlatformSettings();
  }, [loadPlatformSettings]);
  return offers;
};
