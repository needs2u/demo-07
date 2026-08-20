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

const PRODUCT_IMAGES: Record<string, string> = {
  // Trending
  'trend-1': 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=400&auto=format&fit=crop&q=80',
  'trend-2': 'https://images.unsplash.com/photo-1608797178974-15b35a61d121?w=400&auto=format&fit=crop&q=80',
  'trend-3': 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=400&auto=format&fit=crop&q=80',
  'trend-4': 'https://images.unsplash.com/photo-1588252303782-cb80119abd6d?w=400&auto=format&fit=crop&q=80',
  'trend-5': 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=400&auto=format&fit=crop&q=80',
  'trend-6': 'https://images.unsplash.com/photo-1516448620398-c5f44bf9f441?w=400&auto=format&fit=crop&q=80',
  'trend-7': 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400&auto=format&fit=crop&q=80',
  'trend-8': 'https://images.unsplash.com/photo-1425543103986-22abb7d7e8d2?w=400&auto=format&fit=crop&q=80',

  // Electronics
  'elec-prod-1': 'https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?w=400&auto=format&fit=crop&q=80',
  'elec-prod-2': 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=400&auto=format&fit=crop&q=80',
  'elec-prod-3': 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=400&auto=format&fit=crop&q=80',
  'elec-prod-4': 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?w=400&auto=format&fit=crop&q=80',
  'elec-prod-5': 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=400&auto=format&fit=crop&q=80',
  'elec-prod-6': 'https://images.unsplash.com/photo-1601445638532-3c6f6c3aa1d6?w=400&auto=format&fit=crop&q=80',
  'elec-prod-7': 'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?w=400&auto=format&fit=crop&q=80',
  'elec-prod-8': 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=400&auto=format&fit=crop&q=80',
  'elec-prod-9': 'https://images.unsplash.com/photo-1484704849700-f032a568e944?w=400&auto=format&fit=crop&q=80',
  'elec-prod-10': 'https://images.unsplash.com/photo-1546054454-aa26e2b734c7?w=400&auto=format&fit=crop&q=80',
  'elec-prod-11': 'https://images.unsplash.com/photo-1575311373937-040b8e1fd5b6?w=400&auto=format&fit=crop&q=80',
  'elec-prod-12': 'https://images.unsplash.com/photo-1609592424109-dd895697b973?w=400&auto=format&fit=crop&q=80',

  // Fruits
  'fruit-prod-1': 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-2': 'https://images.unsplash.com/photo-1608797178974-15b35a61d121?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-3': 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-4': 'https://images.unsplash.com/photo-1595855759920-86582396756a?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-5': 'https://images.unsplash.com/photo-1508747703725-719777637510?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-6': 'https://images.unsplash.com/photo-1589244159943-460088ed5c92?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-7': 'https://images.unsplash.com/photo-1568584711271-6c929fb49b60?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-8': 'https://images.unsplash.com/photo-1551754626-78724a734da7?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-9': 'https://images.unsplash.com/photo-1588252303782-cb80119abd6d?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-10': 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-11': 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?w=400&auto=format&fit=crop&q=80',
  'fruit-prod-12': 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=400&auto=format&fit=crop&q=80',

  // Clothes / Textiles
  'dress-prod-1': 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=400&auto=format&fit=crop&q=80',
  'dress-prod-2': 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=400&auto=format&fit=crop&q=80',
  'dress-prod-3': 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=400&auto=format&fit=crop&q=80',
  'dress-prod-4': 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=400&auto=format&fit=crop&q=80',
  'dress-prod-5': 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=400&auto=format&fit=crop&q=80',
  'dress-prod-6': 'https://images.unsplash.com/photo-1581655353564-df123a1eb820?w=400&auto=format&fit=crop&q=80',
  'dress-prod-7': 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?w=400&auto=format&fit=crop&q=80',
  'dress-prod-8': 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=400&auto=format&fit=crop&q=80',
  'dress-prod-9': 'https://images.unsplash.com/photo-1591195853828-11db59a44f6b?w=400&auto=format&fit=crop&q=80',
  'dress-prod-10': 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=400&auto=format&fit=crop&q=80',
  'dress-prod-11': 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=400&auto=format&fit=crop&q=80',
  'dress-prod-12': 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=400&auto=format&fit=crop&q=80',

  // Grocery
  'grocery-prod-1': 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-2': 'https://images.unsplash.com/photo-1516448620398-c5f44bf9f441?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-3': 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-4': 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-5': 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-6': 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-7': 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-8': 'https://images.unsplash.com/photo-1608797178974-15b35a61d121?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-9': 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-10': 'https://images.unsplash.com/photo-1589927986089-35812388d1f4?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-11': 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&auto=format&fit=crop&q=80',
  'grocery-prod-12': 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=400&auto=format&fit=crop&q=80',
};


interface Props {
  navigation?: any;
}

export function MiniCartDrawer({ navigation }: Props) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 640;

  const {
    cart,
    isMiniCartOpen,
    closeMiniCart,
    updateCartQuantity,
    removeFromCart,
    lastAddedItemId,
  } = useStore();

  const slideAnim = useRef(new Animated.Value(450)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isMiniCartOpen) {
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
  }, [isMiniCartOpen]);

  if (!isMiniCartOpen) return null;

  const totalQuantity = cart.reduce((sum, item: any) => sum + (item.quantity || 1), 0);
  const subtotal = cart.reduce((sum, item: any) => {
    const rawPrice = item.price || 0;
    const parsed = typeof rawPrice === 'number' ? rawPrice : parseFloat(String(rawPrice).replace(/[^\d.]/g, ''));
    const itemPrice = isNaN(parsed) ? 0 : parsed;
    return sum + itemPrice * (item.quantity || 1);
  }, 0);

  const drawerWidth = isDesktop ? 360 : Math.min(width * 0.88, 340);

  const handleViewCart = () => {
    closeMiniCart();
    if (navigation) {
      navigation.navigate('Cart');
    }
  };

  const handleCheckout = () => {
    closeMiniCart();
    if (navigation) {
      navigation.navigate('Cart', { mode: 'store' });
    }
  };

  return (
    <Animated.View
      style={[
        styles.drawerPanel,
        { width: drawerWidth, transform: [{ translateX: slideAnim }] },
      ]}
      pointerEvents="box-none"
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerTitleCol}>
          <View style={styles.headerStatusRow}>
            <View style={styles.greenCheckBadge}>
              <LucideIcon name="Check" size={14} color="#ffffff" />
            </View>
            <Text style={styles.headerTitleText}>
              {lastAddedItemId ? 'Added to Cart' : 'Your Cart'}
            </Text>
          </View>
          <Text style={styles.headerSubtitleText}>
            {totalQuantity} {totalQuantity === 1 ? 'item' : 'items'} in your cart
          </Text>
        </View>

        <TouchableOpacity
          style={styles.closeBtn}
          onPress={closeMiniCart}
          activeOpacity={0.7}
        >
          <LucideIcon name="X" size={18} color="#64748b" />
        </TouchableOpacity>
      </View>

      {/* Cart Contents */}
      {cart.length === 0 ? (
        /* Empty State */
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconCircle}>
            <LucideIcon name="ShoppingCart" size={36} color="#059669" />
          </View>
          <Text style={styles.emptyTitleText}>Your cart is empty</Text>
          <Text style={styles.emptySubtext}>Add products to see them here.</Text>
          <TouchableOpacity
            style={styles.continueShoppingBtn}
            onPress={closeMiniCart}
            activeOpacity={0.8}
          >
            <Text style={styles.continueShoppingBtnText}>Continue Shopping</Text>
          </TouchableOpacity>
        </View>
      ) : (
        /* Scrollable Cart Items List */
        <View style={styles.cartBody}>
          <ScrollView
            style={{ flex: 1 }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.cartListScroll}
          >
            {cart.map((item: any) => {
              const rawPrice = item.price || 0;
              const isNumeric = typeof rawPrice === 'number' || !isNaN(parseFloat(String(rawPrice).replace(/[^\d.]/g, '')));
              
              const itemPriceNum = typeof rawPrice === 'number' ? rawPrice : parseFloat(String(rawPrice).replace(/[^\d.]/g, ''));
              const safeItemPrice = isNaN(itemPriceNum) ? 0 : itemPriceNum;
              
              const rawOrigPrice = item.originalPrice || safeItemPrice * 2;
              const origPriceNum = typeof rawOrigPrice === 'number' ? rawOrigPrice : parseFloat(String(rawOrigPrice).replace(/[^\d.]/g, ''));
              const safeOrigPrice = isNaN(origPriceNum) ? 0 : origPriceNum;
              
              const discountStr = item.discount || '50% OFF';

              return (
                <View
                  key={item.id}
                  style={styles.cartCard}
                >
                  {/* Left Product Image */}
                  <View style={styles.cardImageWrapper}>
                    {(() => {
                      const itemImage = item.image || PRODUCT_IMAGES[item.id];
                      return itemImage ? (
                        <Image
                          source={typeof itemImage === 'string' ? { uri: itemImage } : itemImage}
                          style={styles.cardImg}
                          contentFit="contain"
                        />
                      ) : (
                        <LucideIcon name="Package" size={24} color="#94a3b8" />
                      );
                    })()}
                  </View>

                  {/* Right Item Details */}
                  <View style={styles.cardInfoCol}>
                    <View style={styles.cardHeaderRow}>
                      <Text style={styles.brandText} numberOfLines={1}>
                        {item.brand || 'N2U'}
                      </Text>
                      <TouchableOpacity
                        onPress={() => removeFromCart(item.id)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <LucideIcon name="Trash2" size={15} color="#94a3b8" />
                      </TouchableOpacity>
                    </View>

                    <Text style={styles.itemTitleText} numberOfLines={1}>
                      {String(typeof item.title === 'string' ? item.title : (typeof item.name === 'string' ? item.name : (item.name?.name || item.id || 'Product')))}
                    </Text>
                    <Text style={styles.itemSubtitleText} numberOfLines={1}>
                      {String(item.subtitle || item.brand || 'Product')}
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
                            <Text style={styles.discountBadgeText}>
                              {discountStr}
                            </Text>
                          </View>
                        )}
                      </View>

                      {/* Stepper Controls */}
                      <View style={styles.stepperContainer}>
                        <TouchableOpacity
                          style={styles.stepperBtn}
                          onPress={() => updateCartQuantity(item.id, (item.quantity || 1) - 1)}
                          activeOpacity={0.7}
                        >
                          <LucideIcon name="Minus" size={12} color="#059669" />
                        </TouchableOpacity>

                        <Text style={styles.stepperQtyText}>
                          {item.quantity || 1}
                        </Text>

                        <TouchableOpacity
                          style={styles.stepperBtn}
                          onPress={() => updateCartQuantity(item.id, (item.quantity || 1) + 1)}
                          activeOpacity={0.7}
                        >
                          <LucideIcon name="Plus" size={12} color="#059669" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                </View>
              );
            })}
          </ScrollView>

          {/* Footer Summary Container */}
          <View style={styles.footerContainer}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Subtotal</Text>
              <Text style={styles.summaryValue}>₹{subtotal.toLocaleString('en-IN')}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Delivery</Text>
              <Text style={styles.deliveryFreeText}>FREE</Text>
            </View>
            
            <View style={[styles.summaryRow, styles.totalRow]}>
              <Text style={styles.totalLabel}>Total Amount</Text>
              <Text style={styles.totalValue}>₹{subtotal.toLocaleString('en-IN')}</Text>
            </View>

            <View style={styles.btnRow}>
              <TouchableOpacity
                style={styles.viewCartBtn}
                onPress={handleViewCart}
                activeOpacity={0.8}
              >
                <Text style={styles.viewCartBtnText}>View Cart</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.checkoutBtn}
                onPress={handleCheckout}
                activeOpacity={0.8}
              >
                <Text style={styles.checkoutBtnText}>Proceed</Text>
                <LucideIcon name="ArrowRight" size={12} color="#ffffff" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  drawerPanel: {
    position: 'absolute',
    top: 58,
    right: 0,
    height: 560,
    backgroundColor: '#ffffff',
    borderRadius: 0,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: -4, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 20,
    zIndex: 9999,
    flexDirection: 'column',
  },

  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    backgroundColor: '#ffffff',
  },
  headerTitleCol: {
    flex: 1,
  },
  headerStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  greenCheckBadge: {
    width: 18,
    height: 18,
    borderRadius: 0,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 7,
  },
  headerTitleText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
  },
  headerSubtitleText: {
    fontSize: 10.5,
    color: '#64748b',
    marginTop: 1,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 0,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Empty State */
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 0,
    backgroundColor: '#e8f7ec',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitleText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 6,
  },
  emptySubtext: {
    fontSize: 12.5,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 20,
  },
  continueShoppingBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 0,
    backgroundColor: '#059669',
  },
  continueShoppingBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff',
  },

  /* Cart Items Body */
  cartBody: {
    height: 380,
    flexDirection: 'column',
    overflow: 'hidden',
  },
  cartListScroll: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  cartCard: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e8ecf0',
    paddingVertical: 5,
    paddingHorizontal: 8,
    shadowColor: 'transparent',
    shadowOpacity: 0,
    elevation: 0,
  },
  cartCardHighlighted: {
    backgroundColor: '#f0fdf4',
    borderColor: '#a7f3d0',
  },
  cardImageWrapper: {
    width: 44,
    height: 44,
    borderRadius: 6,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  cardImg: {
    width: '88%',
    height: '88%',
  },
  cardInfoCol: {
    flex: 1,
    justifyContent: 'space-between',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandText: {
    fontSize: 9,
    fontWeight: '400',
    color: '#94a3b8',
    textTransform: 'uppercase',
  },
  itemTitleText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#0f172a',
    marginTop: 1,
  },
  itemSubtitleText: {
    fontSize: 10,
    color: '#64748b',
    marginBottom: 3,
  },
  cardBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  pricingCol: {},
  currentPriceText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#0f172a',
  },
  origPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  origPriceText: {
    fontSize: 9.5,
    color: '#94a3b8',
    textDecorationLine: 'line-through',
  },
  discountBadgeText: {
    fontSize: 9,
    fontWeight: '600',
    color: '#059669',
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.2,
    borderColor: '#059669',
    borderRadius: 6,
    backgroundColor: '#ffffff',
    paddingHorizontal: 4,
    paddingVertical: 1,
    gap: 6,
  },
  stepperBtn: {
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperQtyText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#059669',
    minWidth: 12,
    textAlign: 'center',
  },

  /* Footer Summary */
  footerContainer: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#e8ecf0',
    backgroundColor: '#ffffff',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 3,
  },
  summaryLabel: {
    fontSize: 11,
    color: '#64748b',
  },
  summaryValue: {
    fontSize: 11,
    fontWeight: '500',
    color: '#0f172a',
  },
  deliveryFreeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#059669',
  },
  totalRow: {
    marginTop: 3,
    marginBottom: 8,
    paddingTop: 5,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  totalLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0f172a',
  },
  totalValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#059669',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 6,
  },
  viewCartBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 0,
    borderWidth: 1.5,
    borderColor: '#059669',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewCartBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#059669',
  },
  checkoutBtn: {
    flex: 1.4,
    flexDirection: 'row',
    paddingVertical: 8,
    borderRadius: 0,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  checkoutBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#ffffff',
  },
});
