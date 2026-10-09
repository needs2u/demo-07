import React from 'react';
import { View, Text } from 'react-native';
import { LucideIcon } from './LucideIcon';

// The rating admin entered for a service or sub-service (Catalog > edit >
// Rating / Reviews), shown on its card as "4.2 (10k reviews)". These are
// the figures admin typed, not an average of customer reviews. Nothing is
// shown when admin has not set a rating.
export const hasCardRating = (rating: unknown): boolean => {
  const value = Number(rating);
  return Number.isFinite(value) && value > 0;
};

export const CardRating: React.FC<{
  rating?: number | string | null;
  reviews?: string | number | null;
  // Text size; the star scales with it.
  size?: number;
  // Small cards have no room for the word "reviews": "4.2 (10k)".
  compact?: boolean;
}> = ({ rating, reviews, size = 11, compact = false }) => {
  if (!hasCardRating(rating)) return null;
  const value = Math.min(5, Number(rating));
  const count = reviews === null || reviews === undefined ? '' : String(reviews).trim();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }} accessible accessibilityLabel={`Rated ${value.toFixed(1)} out of 5${count ? `, ${count} reviews` : ''}`}>
      <LucideIcon name="Star" size={size} color="#F59E0B" fill="#F59E0B" />
      <Text style={{ fontSize: size, fontWeight: '800', color: '#334155', marginLeft: 3 }}>{value.toFixed(1)}</Text>
      {count ? (
        <Text style={{ fontSize: size - 1, fontWeight: '600', color: '#94a3b8', marginLeft: 3 }} numberOfLines={1}>
          ({count}{compact ? '' : ' reviews'})
        </Text>
      ) : null}
    </View>
  );
};

export default CardRating;
