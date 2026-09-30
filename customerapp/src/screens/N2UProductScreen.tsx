import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { Ionicons } from '@expo/vector-icons';
import { resolveImageUrl } from '../api/client';
import { LucideIcon } from '../components/LucideIcon';
import { useResponsive } from '../lib/useResponsive';

type Props = NativeStackScreenProps<RootStackParamList, 'N2UProduct'>;

export default function N2UProductScreen({ route, navigation }: Props) {
  const { product } = route.params || {};
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  // Was a module-scope Dimensions.get('window') snapshot baked into the
  // carousel's StyleSheet width — stale on rotation/fold. useWindowDimensions()
  // re-renders live, so the carousel stays sized to the actual current width.
  const { width } = useWindowDimensions();
  const { isTablet, layout } = useResponsive();
  // On a tablet, a full-width * 0.8-tall carousel/content column becomes
  // an oversized image and edge-to-edge text — cap the content to the
  // same centered max width the rest of the app uses on larger screens.
  const contentWidth = isTablet ? layout.maxContentWidth : width;

  if (!product) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>Product not found</Text>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.goBackButton}>
          <Text style={styles.goBackText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Combine images
  let imagesToDisplay: string[] = [];
  if (product.images && product.images.length > 0) {
    imagesToDisplay = product.images;
  } else if (product.imageKey) {
    imagesToDisplay = [product.imageKey];
  }

  const handleScroll = (event: any) => {
    const slideSize = event.nativeEvent.layoutMeasurement.width;
    const index = Math.floor(event.nativeEvent.contentOffset.x / slideSize);
    setActiveImageIndex(index);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={[styles.header, isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconButton}>
          <Ionicons name="arrow-back" size={24} color="#0f172a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Product Details</Text>
        <TouchableOpacity style={styles.iconButton}>
          <Ionicons name="share-outline" size={24} color="#0f172a" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>

        {/* Image Carousel */}
        <View style={[styles.carouselContainer, { width: contentWidth, height: contentWidth * 0.8, alignSelf: 'center' }]}>
          {imagesToDisplay.length > 0 ? (
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={handleScroll}
              style={[styles.carousel, { width: contentWidth }]}
            >
              {imagesToDisplay.map((imgKey, index) => (
                <Image
                  key={index}
                  source={{ uri: resolveImageUrl(imgKey) || '' }}
                  style={[styles.carouselImage, { width: contentWidth }]}
                  contentFit="cover"
                />
              ))}
            </ScrollView>
          ) : (
            <View style={styles.placeholderImage}>
              <LucideIcon name={(product.icon as any) || 'Package'} size={60} color="#94a3b8" />
            </View>
          )}
          
          {/* Pagination Dots */}
          {imagesToDisplay.length > 1 && (
            <View style={styles.pagination}>
              {imagesToDisplay.map((_, index) => (
                <View
                  key={index}
                  style={[
                    styles.dot,
                    activeImageIndex === index ? styles.activeDot : styles.inactiveDot
                  ]}
                />
              ))}
            </View>
          )}
        </View>

        {/* Product Info */}
        <View style={[styles.infoSection, { width: contentWidth, alignSelf: 'center' }]}>
          <View style={styles.titleRow}>
            <Text style={styles.productName}>{product.name}</Text>
            <Text style={styles.productPrice}>₹{Number(product.price || 0).toFixed(0)}</Text>
          </View>
          
          {product.estimatedTime && (
            <View style={styles.tagContainer}>
              <Ionicons name="time-outline" size={14} color="#083281" />
              <Text style={styles.tagText}>Est. Time: {product.estimatedTime}</Text>
            </View>
          )}

          {/* Description */}
          {product.description ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Description</Text>
              <Text style={styles.descriptionText}>{product.description}</Text>
            </View>
          ) : null}

          {/* Features */}
          {product.features && product.features.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Features</Text>
              <View style={styles.featuresList}>
                {product.features.map((feature: string, index: number) => (
                  <View key={index} style={styles.featureItem}>
                    <View style={styles.featureBullet} />
                    <Text style={styles.featureText}>{feature}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
          
        </View>
      </ScrollView>

      {/* Bottom Action Bar */}
      <View style={[styles.bottomBar, isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined]}>
        <TouchableOpacity style={styles.secondaryButton}>
          <Ionicons name="chatbubble-outline" size={24} color="#083281" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.primaryButton}>
          <Text style={styles.primaryButtonText}>Contact Supplier</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  errorText: {
    fontSize: 18,
    color: '#64748b',
    marginBottom: 20,
  },
  goBackButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#083281',
    borderRadius: 8,
  },
  goBackText: {
    color: '#fff',
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  carouselContainer: {
    position: 'relative',
    backgroundColor: '#f8fafc',
  },
  carousel: {
    height: '100%',
  },
  carouselImage: {
    height: '100%',
  },
  placeholderImage: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pagination: {
    flexDirection: 'row',
    position: 'absolute',
    bottom: 15,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginHorizontal: 4,
  },
  activeDot: {
    backgroundColor: '#ffffff',
    width: 20,
  },
  inactiveDot: {
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
  },
  infoSection: {
    padding: 20,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  productName: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0f172a',
    flex: 1,
    marginRight: 15,
  },
  productPrice: {
    fontSize: 22,
    fontWeight: '800',
    color: '#083281',
  },
  tagContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginBottom: 25,
  },
  tagText: {
    fontSize: 13,
    color: '#083281',
    fontWeight: '600',
    marginLeft: 6,
  },
  section: {
    marginBottom: 25,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 12,
  },
  descriptionText: {
    fontSize: 15,
    color: '#475569',
    lineHeight: 24,
  },
  featuresList: {
    gap: 12,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  featureBullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#083281',
    marginTop: 9,
    marginRight: 10,
  },
  featureText: {
    fontSize: 15,
    color: '#475569',
    flex: 1,
    lineHeight: 22,
  },
  bottomBar: {
    flexDirection: 'row',
    padding: 20,
    paddingBottom: 30,
    borderTopWidth: 1,
    borderColor: '#f1f5f9',
    backgroundColor: '#ffffff',
    gap: 15,
  },
  secondaryButton: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    flex: 1,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#083281',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#083281',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
});
