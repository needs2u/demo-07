import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { LucideIcon } from '../LucideIcon';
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
  compact?: boolean;
}

export default function B2BBusinessCard({ business, onPress, compact = false }: B2BBusinessCardProps) {
  const { name, category, rating, reviews, location, image, isSponsored, isVerified } = business;

  if (compact) {
    return (
      <TouchableOpacity style={styles.compactCard} onPress={onPress} activeOpacity={0.88}>
        {isSponsored && (
          <View style={styles.sponsoredBadgeCompact}>
            <Text style={styles.sponsoredText}>SPONSORED</Text>
          </View>
        )}

        <Image source={{ uri: image }} style={styles.compactImage} />

        <View style={styles.compactContent}>
          <View style={styles.compactHeader}>
            <Text style={styles.compactName} numberOfLines={1}>{name}</Text>
            {isVerified && <LucideIcon name="CheckCircle" size={14} color={colors.success} />}
          </View>
          <Text style={styles.compactCategory} numberOfLines={1}>{category}</Text>

          <View style={styles.compactStats}>
            <LucideIcon name="Star" size={12} color={colors.warning} />
            <Text style={styles.compactRating}>{rating}</Text>
            <Text style={styles.compactReviews}>({reviews})</Text>
          </View>

          <View style={styles.compactLocation}>
            <LucideIcon name="MapPin" size={12} color={colors.textMuted} />
            <Text style={styles.compactLocationText} numberOfLines={1}>{location}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity style={[globalStyles.card, styles.cardContainer]} onPress={onPress} activeOpacity={0.9}>
      {isSponsored && (
        <View style={styles.sponsoredBadge}>
          <Text style={styles.sponsoredText}>SPONSORED</Text>
        </View>
      )}
      
      <Image source={{ uri: image }} style={styles.image} />
      
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
          {isVerified && <LucideIcon name="CheckCircle" size={18} color={colors.success} />}
        </View>
        <Text style={styles.category}>{category}</Text>
        
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <LucideIcon name="Star" size={16} color={colors.warning} />
            <Text style={styles.rating}>{rating}</Text>
            <Text style={styles.reviews}>({reviews})</Text>
          </View>
          <View style={styles.stat}>
            <LucideIcon name="MapPin" size={16} color={colors.textMuted} />
            <Text style={styles.location} numberOfLines={1}>{location}</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  // ── Full-width card (legacy) ──────────────────────────────────────────────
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

  // ── Compact grid card ─────────────────────────────────────────────────────
  compactCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  sponsoredBadgeCompact: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 10,
    backgroundColor: colors.warning,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 8,
  },
  compactImage: {
    width: '100%',
    height: 110,
    resizeMode: 'cover',
  },
  compactContent: {
    padding: 12,
  },
  compactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 3,
  },
  compactName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    flex: 1,
  },
  compactCategory: {
    fontSize: 11,
    color: colors.primary,
    fontWeight: '600',
    marginBottom: 8,
  },
  compactStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginBottom: 4,
  },
  compactRating: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  compactReviews: {
    fontSize: 11,
    color: '#94a3b8',
  },
  compactLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  compactLocationText: {
    fontSize: 11,
    color: '#94a3b8',
    flex: 1,
  },
});
