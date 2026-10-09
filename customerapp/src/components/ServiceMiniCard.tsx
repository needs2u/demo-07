import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { LucideIcon } from './LucideIcon';
import { CardRating, hasCardRating } from './CardRating';

// The card in the "Recommended For You" and "Trending Services" rows, on
// Home and on the Services page. One component, so the four rows cannot
// drift apart again.
//
// Nothing is drawn over the picture: it is shown whole, as uploaded. The
// rating (admin's own figures, only when set), the Instant tag and any
// discount sit in the text under it.
export const ServiceMiniCard: React.FC<{
  image: any;
  name: string;
  price?: number | null;
  estimatedTime?: string | null;
  discount?: number | null;
  discountType?: string | null;
  rating?: number | string | null;
  reviews?: string | number | null;
  // House helpers can be booked for right now.
  instant?: boolean;
  instantLabel?: string;
  width: number;
  onPress: () => void;
}> = ({ image, name, price, estimatedTime, discount, discountType, rating, reviews, instant, instantLabel = 'Instant', width, onPress }) => (
  <TouchableOpacity
    activeOpacity={0.9}
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={`${name}, ${Number(price || 0).toFixed(2)} rupees`}
    style={{
      width,
      marginRight: 12,
      backgroundColor: '#ffffff',
      borderRadius: 20,
      borderWidth: 1,
      borderColor: 'rgba(8, 50, 129, 0.25)',
      overflow: 'hidden',
    }}
  >
    {/* A square box the whole picture fits inside, uncropped. */}
    <Image source={image} style={{ width: '100%', height: width, backgroundColor: '#ffffff' }} contentFit="contain" />

    <View style={{ paddingTop: 6, paddingHorizontal: 10, paddingBottom: 10 }}>
      <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#1e293b' }} numberOfLines={1}>{name}</Text>

      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 4 }}>
        {hasCardRating(rating) ? (
          <View style={{ marginRight: 8 }}>
            <CardRating rating={rating} reviews={reviews} size={10} compact />
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <LucideIcon name="Clock" size={10} color="#94a3b8" />
          <Text style={{ fontSize: 9.5, fontWeight: '600', color: '#94a3b8', marginLeft: 3 }} numberOfLines={1}>{estimatedTime || '1 hr'}</Text>
        </View>
      </View>

      {instant || discount ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 5 }}>
          {instant ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#ecfdf5', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2, marginRight: 5 }}>
              <LucideIcon name="Zap" size={9} color="#10B981" />
              <Text style={{ fontSize: 8.5, fontWeight: '800', color: '#047857', marginLeft: 2 }}>{instantLabel}</Text>
            </View>
          ) : null}
          {discount ? (
            <View style={{ backgroundColor: '#fef2f2', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2 }}>
              <Text style={{ fontSize: 8.5, fontWeight: '800', color: '#dc2626' }}>
                {discountType === 'flat' ? `₹${discount} OFF` : `${discount}% OFF`}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 7, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#f8fafc' }}>
        <Text style={{ fontSize: 13, fontWeight: '700', color: '#10B981' }} numberOfLines={1}>{'₹'}{Number(price || 0).toFixed(2)}</Text>
        <View style={{ backgroundColor: '#10B981', padding: 6, borderRadius: 8 }}>
          <LucideIcon name="ArrowRight" size={10} color="#ffffff" />
        </View>
      </View>
    </View>
  </TouchableOpacity>
);

export default ServiceMiniCard;
