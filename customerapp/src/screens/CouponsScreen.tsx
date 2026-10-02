import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Image } from 'expo-image';
import * as Clipboard from 'expo-clipboard';
import { LucideIcon } from '../components/LucideIcon';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { RootStackScreenProps } from '../navigation/types';
import { useResponsive } from '../lib/useResponsive';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function CouponsScreen() {
  const { isTablet, layout } = useResponsive();
  const navigation = useNavigation<RootStackScreenProps<'Coupons'>['navigation']>();

  const { coupons, loadCoupons, validateCoupon, cart } = useStore(
    useShallow((state) => ({
      coupons: state.coupons,
      loadCoupons: state.loadCoupons,
      validateCoupon: state.validateCoupon,
      cart: state.cart,
    }))
  );

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [inputCode, setInputCode] = useState('');
  const [validating, setValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<{
    success: boolean;
    message: string;
    discount?: number;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [expandedCouponId, setExpandedCouponId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchCoupons = useCallback(async () => {
    try {
      setLoading(true);
      await loadCoupons();
    } catch (e) {
      console.error('Error loading coupons:', e);
    } finally {
      setLoading(false);
    }
  }, [loadCoupons]);

  useEffect(() => {
    fetchCoupons();
  }, [fetchCoupons]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadCoupons();
    } catch (e) {
      console.error('Error refreshing coupons:', e);
    } finally {
      setRefreshing(false);
    }
  }, [loadCoupons]);

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  const handleCopyCode = async (code: string) => {
    try {
      await Clipboard.setStringAsync(code);
      setCopiedCode(code);
      showToast(`Coupon code "${code}" copied to clipboard!`);
      setTimeout(() => {
        setCopiedCode((prev) => (prev === code ? null : prev));
      }, 2500);
    } catch (e) {
      console.error('Failed to copy coupon code', e);
    }
  };

  const handleValidateInput = async () => {
    const trimmed = inputCode.trim().toUpperCase();
    if (!trimmed) return;

    setValidating(true);
    setValidationResult(null);

    try {
      // Test validate with a benchmark cart total of 500
      const res = await validateCoupon(trimmed, 500);
      setValidationResult({
        success: true,
        message: `Great! Code ${trimmed} is active and valid.`,
        discount: res.discountAmount,
      });
      showToast(`Code "${trimmed}" is active! Apply it during checkout.`);
    } catch (err: any) {
      setValidationResult({
        success: false,
        message: err.message || 'Invalid or expired coupon code.',
      });
    } finally {
      setValidating(false);
    }
  };

  const handleUseCoupon = (couponCode: string) => {
    Clipboard.setStringAsync(couponCode);
    if (cart && cart.length > 0) {
      navigation.navigate('Cart');
      showToast(`Code "${couponCode}" copied! Apply it in your cart.`);
    } else {
      navigation.navigate('Categories');
      showToast(`Code "${couponCode}" copied! Select a service to use.`);
    }
  };

  const activeCoupons = Array.isArray(coupons)
    ? coupons.filter((c) => c && c.isActive)
    : [];

  const maxContentWidth = isTablet ? layout.maxContentWidth : SCREEN_WIDTH - 32;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          activeOpacity={0.7}
        >
          <LucideIcon name="ArrowLeft" size={24} color="#0f172a" />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Coupons & Offers</Text>
          <Text style={styles.headerSubtitle}>Save more on your bookings & services</Text>
        </View>
        <TouchableOpacity
          onPress={fetchCoupons}
          style={styles.refreshButton}
          activeOpacity={0.7}
        >
          <LucideIcon name="RefreshCw" size={20} color="#083281" />
        </TouchableOpacity>
      </View>

      {/* Floating Toast Notification */}
      {toastMessage && (
        <View style={styles.toastContainer}>
          <View style={styles.toastContent}>
            <LucideIcon name="CheckCircle" size={18} color="#10b981" />
            <Text style={styles.toastText}>{toastMessage}</Text>
          </View>
        </View>
      )}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          isTablet ? { width: maxContentWidth, alignSelf: 'center' } : undefined,
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#083281']}
            tintColor="#083281"
          />
        }
      >
        {/* Input Coupon Code Card */}
        <View style={styles.inputCard}>
          <View style={styles.inputCardHeader}>
            <View style={styles.iconCircle}>
              <LucideIcon name="Ticket" size={20} color="#083281" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.inputCardTitle}>Have a Coupon Code?</Text>
              <Text style={styles.inputCardSubtitle}>Enter promo code to check eligibility & discount</Text>
            </View>
          </View>

          <View style={styles.inputRow}>
            <View style={styles.textInputWrapper}>
              <TextInput
                style={styles.textInput}
                placeholder="Enter coupon code (e.g. N2U_1)"
                placeholderTextColor="#94a3b8"
                value={inputCode}
                onChangeText={(val) => {
                  setInputCode(val);
                  if (validationResult) setValidationResult(null);
                }}
                autoCapitalize="characters"
                autoCorrect={false}
              />
              {inputCode.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    setInputCode('');
                    setValidationResult(null);
                  }}
                  style={styles.clearInputButton}
                >
                  <LucideIcon name="X" size={16} color="#94a3b8" />
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              onPress={handleValidateInput}
              disabled={validating || !inputCode.trim()}
              style={[
                styles.applyButton,
                !inputCode.trim() && styles.applyButtonDisabled,
              ]}
              activeOpacity={0.8}
            >
              {validating ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.applyButtonText}>Check</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Validation Feedback */}
          {validationResult && (
            <View
              style={[
                styles.feedbackBox,
                validationResult.success ? styles.feedbackSuccess : styles.feedbackError,
              ]}
            >
              <LucideIcon
                name={validationResult.success ? 'CheckCircle' : 'AlertCircle'}
                size={18}
                color={validationResult.success ? '#059669' : '#dc2626'}
              />
              <Text
                style={[
                  styles.feedbackText,
                  validationResult.success ? styles.feedbackTextSuccess : styles.feedbackTextError,
                ]}
              >
                {validationResult.message}
              </Text>
            </View>
          )}
        </View>

        {/* Section Title */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionHeaderLeft}>
            <LucideIcon name="BadgePercent" size={20} color="#059669" />
            <Text style={styles.sectionTitle}>Available Coupons</Text>
          </View>
          {activeCoupons.length > 0 && (
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{activeCoupons.length} Active</Text>
            </View>
          )}
        </View>

        {/* Loading Spinner */}
        {loading && !refreshing ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#083281" />
            <Text style={styles.loadingText}>Fetching best offers for you...</Text>
          </View>
        ) : activeCoupons.length === 0 ? (
          /* Empty State */
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconBg}>
              <LucideIcon name="Gift" size={44} color="#059669" />
            </View>
            <Text style={styles.emptyTitle}>No Active Coupons Right Now</Text>
            <Text style={styles.emptySubtitle}>
              We are working on bringing exciting discounts and seasonal savings your way.
              Stay tuned!
            </Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('Categories')}
              style={styles.exploreButton}
              activeOpacity={0.85}
            >
              <Text style={styles.exploreButtonText}>Browse Services</Text>
              <LucideIcon name="ArrowRight" size={16} color="#ffffff" />
            </TouchableOpacity>
          </View>
        ) : (
          /* List of Coupons */
          <View style={styles.couponsList}>
            {activeCoupons.map((coupon) => {
              const isCopied = copiedCode === coupon.code;
              const isExpanded = expandedCouponId === coupon.id;

              const discountTitle =
                coupon.discountType === 'percentage'
                  ? `Flat ${coupon.discountValue}% OFF`
                  : `Flat ₹${Number(coupon.discountValue || 0).toFixed(2)} OFF`;

              const conditionSubtitle = coupon.minOrderValue
                ? `On orders above ₹${Number(coupon.minOrderValue).toFixed(2)}`
                : 'Valid on all services';

              const expiryFormatted = coupon.expiryDate
                ? new Date(coupon.expiryDate).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                : 'No expiration date';

              return (
                <View key={coupon.id} style={styles.couponWrapper}>
                  {/* Coupon Card with Image Background */}
                  <View style={styles.couponCard}>
                    <Image
                      source={require('../../assets/coupon_bg.png')}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                    />

                    {/* Content on Left 58% (comfortably clearing the 3D gift box on right) */}
                    <View style={styles.cardContent}>
                      <View>
                        <Text style={styles.cardDiscountTitle} numberOfLines={1}>
                          {discountTitle}
                        </Text>
                        <Text style={styles.cardConditionSubtitle} numberOfLines={1}>
                          {conditionSubtitle}
                        </Text>
                      </View>

                      {/* Code and Action Buttons */}
                      <View style={styles.cardBottomRow}>
                        <View style={styles.codePill}>
                          <Text style={styles.codePillText}>{coupon.code}</Text>
                        </View>

                        <View style={styles.cardButtonsRow}>
                          <TouchableOpacity
                            onPress={() => handleCopyCode(coupon.code)}
                            style={[
                              styles.copyButton,
                              isCopied && styles.copyButtonActive,
                            ]}
                            activeOpacity={0.8}
                          >
                            <LucideIcon
                              name={isCopied ? 'Check' : 'Copy'}
                              size={12}
                              color={isCopied ? '#ffffff' : '#065F46'}
                            />
                            <Text
                              style={[
                                styles.copyButtonText,
                                isCopied && styles.copyButtonTextActive,
                              ]}
                            >
                              {isCopied ? 'COPIED' : 'COPY'}
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            onPress={() => handleUseCoupon(coupon.code)}
                            style={styles.useButton}
                            activeOpacity={0.8}
                          >
                            <Text style={styles.useButtonText}>USE</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  </View>

                  {/* Expandable Terms & Details Footer */}
                  <View style={styles.cardFooter}>
                    <TouchableOpacity
                      onPress={() =>
                        setExpandedCouponId(isExpanded ? null : coupon.id)
                      }
                      style={styles.detailsToggle}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.detailsToggleText}>
                        {isExpanded ? 'Hide Offer Details' : 'View Offer Details & Terms'}
                      </Text>
                      <LucideIcon
                        name={isExpanded ? 'ChevronUp' : 'ChevronDown'}
                        size={16}
                        color="#059669"
                      />
                    </TouchableOpacity>

                    {isExpanded && (
                      <View style={styles.detailsContent}>
                        <View style={styles.detailRow}>
                          <Text style={styles.detailLabel}>Minimum Order:</Text>
                          <Text style={styles.detailValue}>
                            ₹{Number(coupon.minOrderValue || 0).toFixed(2)}
                          </Text>
                        </View>

                        {coupon.maxDiscount && (
                          <View style={styles.detailRow}>
                            <Text style={styles.detailLabel}>Maximum Discount:</Text>
                            <Text style={styles.detailValue}>
                              ₹{Number(coupon.maxDiscount).toFixed(2)}
                            </Text>
                          </View>
                        )}

                        <View style={styles.detailRow}>
                          <Text style={styles.detailLabel}>Validity:</Text>
                          <Text style={styles.detailValue}>{expiryFormatted}</Text>
                        </View>

                        <View style={styles.detailRow}>
                          <Text style={styles.detailLabel}>Usage Limit:</Text>
                          <Text style={styles.detailValue}>
                            {coupon.usageLimitPerUser || 1} time(s) per user
                          </Text>
                        </View>

                        <View style={styles.termsNote}>
                          <Text style={styles.termsNoteText}>
                            • Apply coupon code in Cart or Booking screen to redeem.
                          </Text>
                          <Text style={styles.termsNoteText}>
                            • Cannot be combined with other promotional codes.
                          </Text>
                        </View>
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* How to use coupons section */}
        <View style={styles.howToCard}>
          <Text style={styles.howToTitle}>How to use coupons?</Text>
          <View style={styles.stepItem}>
            <View style={styles.stepNumberBadge}>
              <Text style={styles.stepNumberText}>1</Text>
            </View>
            <Text style={styles.stepDesc}>
              Tap <Text style={{ fontWeight: '700' }}>COPY</Text> on any coupon above to copy the code.
            </Text>
          </View>
          <View style={styles.stepItem}>
            <View style={styles.stepNumberBadge}>
              <Text style={styles.stepNumberText}>2</Text>
            </View>
            <Text style={styles.stepDesc}>
              Add your desired services or items to the Cart.
            </Text>
          </View>
          <View style={styles.stepItem}>
            <View style={styles.stepNumberBadge}>
              <Text style={styles.stepNumberText}>3</Text>
            </View>
            <Text style={styles.stepDesc}>
              Paste or select the coupon code at checkout to enjoy instant savings!
            </Text>
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  headerTitleContainer: {
    flex: 1,
    marginLeft: 12,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748b',
    marginTop: 1,
  },
  refreshButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
  },
  toastContainer: {
    position: 'absolute',
    top: 75,
    left: 20,
    right: 20,
    zIndex: 999,
    alignItems: 'center',
  },
  toastContent: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#064E3B',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  toastText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 8,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  inputCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 20,
  },
  inputCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  inputCardSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  textInputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    height: 48,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    letterSpacing: 0.5,
  },
  clearInputButton: {
    padding: 4,
  },
  applyButton: {
    backgroundColor: '#083281',
    borderRadius: 14,
    paddingHorizontal: 20,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyButtonDisabled: {
    backgroundColor: '#94A3B8',
  },
  applyButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    padding: 10,
    borderRadius: 12,
  },
  feedbackSuccess: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    borderWidth: 1,
  },
  feedbackError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
  },
  feedbackText: {
    fontSize: 12.5,
    fontWeight: '600',
    marginLeft: 8,
    flex: 1,
  },
  feedbackTextSuccess: {
    color: '#065F46',
  },
  feedbackTextError: {
    color: '#991B1B',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    paddingHorizontal: 2,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  countBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803D',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 50,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748b',
    fontWeight: '600',
  },
  emptyContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginVertical: 10,
  },
  emptyIconBg: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 19,
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  exploreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#083281',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 14,
  },
  exploreButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  couponsList: {
    gap: 16,
    marginBottom: 20,
  },
  couponWrapper: {
    borderRadius: 22,
    backgroundColor: '#ffffff',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  couponCard: {
    width: '100%',
    height: 145,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#E6F9EE',
  },
  cardContent: {
    width: '58%',
    height: '100%',
    paddingLeft: 14,
    paddingRight: 6,
    paddingTop: 38,
    paddingBottom: 10,
    justifyContent: 'space-between',
  },
  cardDiscountTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#064E3B',
    letterSpacing: -0.3,
  },
  cardConditionSubtitle: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#047857',
    marginTop: 2,
  },
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(5, 150, 105, 0.2)',
  },
  codePill: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  codePillText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#065F46',
    letterSpacing: 0.8,
  },
  cardButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#ffffff',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#059669',
  },
  copyButtonActive: {
    backgroundColor: '#059669',
    borderColor: '#059669',
  },
  copyButtonText: {
    fontSize: 8.5,
    fontWeight: '900',
    color: '#065F46',
    letterSpacing: 0.3,
  },
  copyButtonTextActive: {
    color: '#ffffff',
  },
  useButton: {
    backgroundColor: '#059669',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  useButtonText: {
    fontSize: 8.5,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 0.5,
  },
  cardFooter: {
    backgroundColor: '#F8FAFC',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  detailsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  detailsToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
  },
  detailsContent: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    gap: 6,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  termsNote: {
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 3,
  },
  termsNoteText: {
    fontSize: 11,
    color: '#94a3b8',
    lineHeight: 15,
  },
  howToCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 6,
  },
  howToTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 12,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  stepNumberBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  stepNumberText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#083281',
  },
  stepDesc: {
    fontSize: 12.5,
    color: '#475569',
    flex: 1,
  },
});
