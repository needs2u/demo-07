import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { LucideIcon } from './LucideIcon';
import { useStore } from '../store/useStore';

interface Props {
  navigation?: any;
}

export function SavedItemsDrawer({ navigation }: Props) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 640;

  const {
    savedItems,
    isSavedOpen,
    setSavedOpen,
    toggleSavedItem,
    cart,
    addToCart,
    updateCartQuantity,
  } = useStore();

  const slideAnim = useRef(new Animated.Value(450)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isSavedOpen) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 450,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isSavedOpen]);

  if (!isSavedOpen) return null;

  const drawerWidth = isDesktop ? 360 : Math.min(width * 0.88, 340);

  const handleClose = () => {
    setSavedOpen(false);
  };

  const handleAddToCart = (item: any) => {
    addToCart(item);
    // Remove from saved items when added to cart
    toggleSavedItem(item);
  };

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 999999 }]} pointerEvents="box-none">
      {/* Backdrop */}
      <Animated.View
        style={[styles.backdrop, { opacity: fadeAnim }]}
        pointerEvents="auto"
      >
        <TouchableOpacity style={StyleSheet.absoluteFill} onPress={handleClose} activeOpacity={1} />
      </Animated.View>

      {/* Drawer Panel */}
      <Animated.View
        style={[
          styles.drawerPanel,
          { width: drawerWidth, transform: [{ translateX: slideAnim }] },
        ]}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={styles.headerTitleCol}>
            <View style={styles.headerStatusRow}>
              <View style={styles.heartBadge}>
                <LucideIcon name="Heart" size={14} color="#ffffff" />
              </View>
              <Text style={styles.headerTitleText}>Saved Items</Text>
            </View>
            <Text style={styles.headerSubtitleText}>
              {savedItems.length} {savedItems.length === 1 ? 'item' : 'items'} saved
            </Text>
          </View>

          <TouchableOpacity
            style={styles.closeBtn}
            onPress={handleClose}
            activeOpacity={0.7}
          >
            <LucideIcon name="X" size={18} color="#64748b" />
          </TouchableOpacity>
        </View>

        {/* Contents */}
        {savedItems.length === 0 ? (
          /* Empty State */
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <LucideIcon name="Heart" size={36} color="#ef4444" />
            </View>
            <Text style={styles.emptyTitleText}>Your list is empty</Text>
            <Text style={styles.emptySubtext}>Save products while shopping to see them here.</Text>
            <TouchableOpacity
              style={styles.continueShoppingBtn}
              onPress={handleClose}
              activeOpacity={0.8}
            >
              <Text style={styles.continueShoppingBtnText}>Continue Shopping</Text>
            </TouchableOpacity>
          </View>
        ) : (
          /* Scrollable Saved Items List */
          <View style={styles.body}>
            <ScrollView
              style={{ flex: 1 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.listScroll}
            >
              {savedItems.map((item: any) => {
                const cartItem = cart.find((x: any) => x.id === item.id);
                const cartQty = cartItem ? (cartItem.quantity || 1) : 0;

                const rawPrice = item.price || 0;
                const isNumeric = typeof rawPrice === 'number' || !isNaN(parseFloat(String(rawPrice).replace(/[^\d.]/g, '')));
                const itemPriceNum = typeof rawPrice === 'number' ? rawPrice : parseFloat(String(rawPrice).replace(/[^\d.]/g, ''));
                const safeItemPrice = isNaN(itemPriceNum) ? 0 : itemPriceNum;
                
                const rawOrigPrice = item.originalPrice || safeItemPrice * 2;
                const origPriceNum = typeof rawOrigPrice === 'number' ? rawOrigPrice : parseFloat(String(rawOrigPrice).replace(/[^\d.]/g, ''));
                const safeOrigPrice = isNaN(origPriceNum) ? 0 : origPriceNum;

                return (
                  <View key={item.id} style={styles.card}>
                    {/* Left Product Image */}
                    <View style={styles.cardImageWrapper}>
                      {item.image ? (
                        <Image
                          source={{ uri: item.image }}
                          style={styles.cardImg}
                          contentFit="contain"
                        />
                      ) : (
                        <LucideIcon name="Package" size={24} color="#94a3b8" />
                      )}
                    </View>

                    {/* Right Item Details */}
                    <View style={styles.cardInfoCol}>
                      <View style={styles.cardHeaderRow}>
                        <Text style={styles.brandText} numberOfLines={1}>
                          {item.brand || 'N2U'}
                        </Text>
                        <TouchableOpacity
                          onPress={() => toggleSavedItem(item)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <LucideIcon name="Heart" size={15} color="#ef4444" />
                        </TouchableOpacity>
                      </View>

                      <Text style={styles.itemTitleText} numberOfLines={1}>
                        {item.title || item.name}
                      </Text>
                      <Text style={styles.itemSubtitleText} numberOfLines={1}>
                        {item.subtitle || 'Product'}
                      </Text>

                      {/* Pricing & Stepper Row */}
                      <View style={styles.cardBottomRow}>
                        <View style={styles.pricingCol}>
                          <Text style={styles.currentPriceText}>
                            {isNumeric ? `₹${safeItemPrice.toLocaleString('en-IN')}` : String(rawPrice)}
                          </Text>
                          {isNumeric && (
                            <View style={styles.origPriceRow}>
                              <Text style={styles.origPriceText}>
                                ₹{safeOrigPrice.toLocaleString('en-IN')}
                              </Text>
                            </View>
                          )}
                        </View>

                        {/* Add to Cart button or Stepper */}
                        <View style={{ minWidth: 100 }}>
                          {cartQty === 0 ? (
                            <TouchableOpacity
                              style={styles.addBtn}
                              onPress={() => handleAddToCart(item)}
                              activeOpacity={0.8}
                            >
                              <LucideIcon name="Plus" size={12} color="#059669" />
                              <Text style={styles.addBtnText}>Add</Text>
                            </TouchableOpacity>
                          ) : (
                            <View style={styles.stepperContainer}>
                              <TouchableOpacity
                                style={styles.stepperBtn}
                                onPress={() => updateCartQuantity(item.id, cartQty - 1)}
                                activeOpacity={0.7}
                              >
                                <LucideIcon name="Minus" size={10} color="#059669" />
                              </TouchableOpacity>

                              <Text style={styles.stepperQtyText}>{cartQty}</Text>

                              <TouchableOpacity
                                style={styles.stepperBtn}
                                onPress={() => updateCartQuantity(item.id, cartQty + 1)}
                                activeOpacity={0.7}
                              >
                                <LucideIcon name="Plus" size={10} color="#059669" />
                              </TouchableOpacity>
                            </View>
                          )}
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    zIndex: 999998,
  },
  drawerPanel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    backgroundColor: '#ffffff',
    zIndex: 999999,
    shadowColor: '#0f172a',
    shadowOffset: { width: -4, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 20,
    flexDirection: 'column',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  headerTitleCol: {
    flex: 1,
    marginRight: 12,
  },
  headerStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  heartBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#ef4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  headerSubtitleText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '400',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fafc',
  },
  body: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  listScroll: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 12,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 12,
  },
  cardImageWrapper: {
    width: 64,
    height: 64,
    borderRadius: 8,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  cardImg: {
    width: '100%',
    height: '100%',
  },
  cardInfoCol: {
    flex: 1,
    justifyContent: 'space-between',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  brandText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
    textTransform: 'uppercase',
  },
  itemTitleText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
    lineHeight: 16,
  },
  itemSubtitleText: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '400',
    marginBottom: 6,
  },
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pricingCol: {
    flex: 1,
  },
  currentPriceText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  origPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  origPriceText: {
    fontSize: 10,
    color: '#94a3b8',
    textDecorationLine: 'line-through',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#059669',
    borderRadius: 6,
    paddingVertical: 5,
    paddingHorizontal: 12,
    gap: 4,
  },
  addBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#059669',
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    height: 26,
    paddingHorizontal: 2,
    justifyContent: 'space-between',
  },
  stepperBtn: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperQtyText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0f172a',
    textAlign: 'center',
    minWidth: 18,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: '#ffffff',
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#fef2f2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitleText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 6,
  },
  emptySubtext: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 24,
  },
  continueShoppingBtn: {
    backgroundColor: '#ef4444',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  continueShoppingBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#ffffff',
  },
});
