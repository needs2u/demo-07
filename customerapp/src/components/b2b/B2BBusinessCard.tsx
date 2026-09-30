import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
// expo-image instead of RN's plain Image — real disk/memory caching and
// lazy/progressive loading, which matters here since this card is rendered
// repeatedly in a scrollable business list, each with its own remote photo.
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { colors, globalStyles } from '../../screens/b2b/b2bStyles';

interface Business {
  id: number;
  name: string;
  category: string;
  rating: number;
  reviews: number;
  location: string;
  image: string;
  isSponsored?: boolean;
  isVerified?: boolean;
}

interface B2BBusinessCardProps {
  business: Business;
  onPress: () => void;
}

export default function B2BBusinessCard({ business, onPress }: B2BBusinessCardProps) {
  const { name, category, rating, reviews, location, image, isSponsored, isVerified } = business;

  return (
    <TouchableOpacity style={[globalStyles.card, styles.cardContainer]} onPress={onPress} activeOpacity={0.9}>
      {isSponsored && (
        <View style={styles.sponsoredBadge}>
          <Text style={styles.sponsoredText}>SPONSORED</Text>
        </View>
      )}
      
      <Image source={{ uri: image }} style={styles.image} recyclingKey={String(business.id)} />
      
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
          {isVerified && <Ionicons name="checkmark-circle" size={18} color={colors.success} />}
        </View>
        <Text style={styles.category}>{category}</Text>
        
        <View style={styles.statsRow}>
          {/* No real review system exists yet — a business with zero
              reviews used to still show a fabricated 4.5-5.0 star rating
              (see backend/src/routes/b2b.ts). Now that new listings
              genuinely default to 0/0, showing "0 ★ (0)" would look like a
              broken/bad business rather than simply "not rated yet" — so
              the stat is hidden entirely until there's a real review to
              show, same as B2BProfileScreen. */}
          {reviews > 0 && (
            <View style={styles.stat}>
              <Ionicons name="star" size={16} color={colors.warning} />
              <Text style={styles.rating}>{Number(rating || 0).toFixed(1)}</Text>
              <Text style={styles.reviews}>({reviews})</Text>
            </View>
          )}
          <View style={styles.stat}>
            <Ionicons name="location" size={16} color={colors.textMuted} />
            <Text style={styles.location} numberOfLines={1}>{location}</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    padding: 0,
    overflow: 'hidden',
    marginBottom: 20,
  },
  sponsoredBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 10,
    backgroundColor: colors.warning,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  sponsoredText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  image: {
    width: '100%',
    height: 150,
  },
  content: {
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  name: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.textMain,
    flexShrink: 1,
  },
  category: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: '500',
    marginBottom: 12,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
  },
  rating: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.textMain,
  },
  reviews: {
    fontSize: 12,
    color: colors.textMuted,
  },
  location: {
    fontSize: 14,
    color: colors.textMuted,
    flex: 1,
  },
});
