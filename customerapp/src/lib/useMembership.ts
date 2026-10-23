import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import apiClient from '../api/client';
import { useStore } from '../store/useStore';

// Customer membership tiers (Standard, Silver, Gold, Platinum…), set by
// admin under Rewards > Membership Tiers. Each tier is a milestone on the
// number of completed bookings; the backend works out where this customer
// is (backend/src/lib/membershipTiers.ts).
export interface MembershipTier {
  id: string;
  name: string;
  minBookings: number;
  color: string;
  benefits: string;
}

export interface MembershipStatus {
  completedBookings: number;
  tier: MembershipTier;
  nextTier: MembershipTier | null;
  bookingsToNext: number;
  progress: number;
  tiers: MembershipTier[];
}

// Re-fetched every time the screen comes into focus, so a booking finished
// a moment ago moves the customer up straight away.
export const useMembership = () => {
  const userId = useStore((state) => state.user?.id);
  const [membership, setMembership] = useState<MembershipStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      if (!userId) {
        setMembership(null);
        setLoading(false);
        return;
      }
      apiClient
        .get('/membership/me')
        .then((res) => { if (!cancelled) setMembership(res.data); })
        .catch((e) => console.log('Could not load membership tier:', e?.message))
        .finally(() => { if (!cancelled) setLoading(false); });
      return () => { cancelled = true; };
    }, [userId]),
  );

  return { membership, loading };
};
