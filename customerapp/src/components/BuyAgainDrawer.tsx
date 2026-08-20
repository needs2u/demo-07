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

export function BuyAgainDrawer({ navigation }: Props) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 640;

  const {
    b2bOrders,
    isBuyAgainOpen,
    setBuyAgainOpen,
    reorderB2BOrder,
  } = useStore();

  const slideAnim = useRef(new Animated.Value(450)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isBuyAgainOpen) {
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
  }, [isBuyAgainOpen]);

  if (!isBuyAgainOpen) return null;

  const drawerWidth = isDesktop ? 380 : Math.min(width * 0.88, 340);

  const handleClose = () => {
    setBuyAgainOpen(false);
  };

  const handleReorder = (orderId: string) => {
    reorderB2BOrder(orderId);
    setBuyAgainOpen(false);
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
              <View style={styles.refreshBadge}>
                <LucideIcon name="ReorderBag" size={13} color="#ffffff" />
              </View>
              <Text style={styles.headerTitleText}>Buy Again</Text>
            </View>
            <Text style={styles.headerSubtitleText}>
              Reorder items from your past B2B purchases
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
        {b2bOrders.length === 0 ? (
          /* Empty State */
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <LucideIcon name="ReorderBag" size={36} color="#059669" />
            </View>
            <Text style={styles.emptyTitleText}>No B2B orders yet</Text>
            <Text style={styles.emptySubtext}>Orders placed from your cart will appear here for fast reordering.</Text>
            <TouchableOpacity
              style={styles.continueShoppingBtn}
              onPress={handleClose}
              activeOpacity={0.8}
            >
              <Text style={styles.continueShoppingBtnText}>Continue Shopping</Text>
            </TouchableOpacity>
          </View>
        ) : (
          /* Scrollable Past Orders List */
          <View style={styles.body}>
            <ScrollView
              style={{ flex: 1 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.listScroll}
            >
              {b2bOrders.map((order: any) => {
                return (
                  <View key={order.id} style={styles.orderCard}>
                    {/* Order Meta Header */}
                    <View style={styles.orderMetaHeader}>
                      <View>
                        <Text style={styles.orderIdText}>{order.id.toUpperCase()}</Text>
                        <Text style={styles.orderDateText}>{order.date}</Text>
                      </View>
                      <TouchableOpacity
                        style={styles.reorderBtn}
                        onPress={() => handleReorder(order.id)}
                        activeOpacity={0.8}
                      >
                        <LucideIcon name="RefreshCw" size={11} color="#ffffff" />
                        <Text style={styles.reorderBtnText}>Reorder</Text>
                      </TouchableOpacity>
                    </View>

                    {/* Order Items List */}
                    <View style={styles.orderItemsList}>
                      {order.items.map((item: any, idx: number) => {
                        return (
                          <View key={`${order.id}-item-${idx}`} style={styles.itemRow}>
                            <View style={styles.itemImageWrapper}>
                              {item.image ? (
                                <Image
                                  source={{ uri: item.image }}
                                  style={styles.itemImg}
                                  contentFit="contain"
                                />
                              ) : (
                                <LucideIcon name="Package" size={16} color="#94a3b8" />
                              )}
                            </View>
                            <View style={styles.itemInfo}>
                              <Text style={styles.itemTitle} numberOfLines={1}>
                                {item.title || item.name}
                              </Text>
                              <Text style={styles.itemQtyPrice}>
                                Qty: {item.quantity || 1} • ₹{(item.price || 0).toLocaleString('en-IN')}
                              </Text>
                            </View>
                          </View>
                        );
                      })}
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
  refreshBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#16a34a',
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
    lineHeight: 16,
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
    gap: 14,
  },
  orderCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
  },
  orderMetaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    backgroundColor: '#f8fafc',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  orderIdText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1e293b',
  },
  orderDateText: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  reorderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16a34a',
    borderRadius: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    gap: 4,
  },
  reorderBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  orderItemsList: {
    padding: 12,
    gap: 10,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  itemImageWrapper: {
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  itemImg: {
    width: '100%',
    height: '100%',
  },
  itemInfo: {
    flex: 1,
  },
  itemTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0f172a',
  },
  itemQtyPrice: {
    fontSize: 10.5,
    color: '#64748b',
    marginTop: 1,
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
    backgroundColor: '#f0fdf4',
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
    backgroundColor: '#16a34a',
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
