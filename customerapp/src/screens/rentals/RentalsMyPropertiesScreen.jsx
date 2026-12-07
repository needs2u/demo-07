import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
  ActivityIndicator,
  FlatList,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useStore } from '../../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { useFocusEffect } from '@react-navigation/native';
import { getPropertyImage } from './utils/imageUtils';
import { useTranslation } from '../../constants/translations';
import { BackButton } from '../../components/BackButton';
import { bhkText, inr, payForListing, planEnded, rentalCostsApi, rentalTypeOf } from './utils/rentalCosts';
import { pgApi, errorText } from './pg/pgApi';

export default function RentalsMyPropertiesScreen({ navigation }) {
  const { user, properties, loadProperties, updateProperty, deleteProperty, getMyProperties } = useStore(
    useShallow((state) => ({
      user: state.user,
      properties: state.properties,
      loadProperties: state.loadProperties,
      updateProperty: state.updateProperty,
      deleteProperty: state.deleteProperty,
      getMyProperties: state.getMyProperties,
    }))
  );
  const { t } = useTranslation();
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'AVAILABLE' | 'RENTED'

  // PG Management of each PG listing (by listing id): not asked yet, waiting
  // for approval, approved, not approved or switched off.
  const [pgByListing, setPgByListing] = useState({});
  const loadPgs = useCallback(() => {
    pgApi.myPgs()
      .then((list) => setPgByListing(Object.fromEntries((list || []).filter((p) => p.propertyId).map((p) => [p.propertyId, p]))))
      .catch(() => {});
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProperties();
      loadPgs();
    }, [loadPgs])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    loadPgs();
    await loadProperties();
    setRefreshing(false);
  };

  const myProperties = getMyProperties ? getMyProperties() : [];

  const filteredProperties = myProperties.filter((item) => {
    if (statusFilter === 'AVAILABLE') return !item.isRented;
    if (statusFilter === 'RENTED') return !!item.isRented;
    return true;
  });

  const totalCount = myProperties.length;
  const availableCount = myProperties.filter((p) => !p.isRented).length;
  const rentedCount = myProperties.filter((p) => p.isRented).length;

  const handleToggleStatus = (item) => {
    const newStatus = !item.isRented;
    const propertyId = item.id || item._id;
    Alert.alert(
      newStatus ? t('rentalsmyprops_mark_rented_title') : t('rentalsmyprops_mark_available_title'),
      newStatus
        ? t('rentalsmyprops_mark_rented_body')
        : t('rentalsmyprops_mark_available_body'),
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('confirm'),
          onPress: async () => {
            const result = await updateProperty(propertyId, { isRented: newStatus });
            if (result?.success === false) {
              Alert.alert(t('rentalsmyprops_update_failed_title'), result.error || t('rentalsmyprops_update_failed_body'));
            }
          },
        },
      ]
    );
  };

  // What is owed is asked of the server, not worked out here. A listing whose
  // plan ended may come straight back, if it costs nothing or another plan has room.
  const handlePay = async (item) => {
    const propertyId = item.id || item._id;
    try {
      const due = await rentalCostsApi.due(propertyId);
      if (due.restored) {
        Alert.alert('Back live', due.message);
        await loadProperties();
        return;
      }
      const payment = await payForListing(navigation, { propertyId, planId: due.planId, amount: due.total });
      if (payment.paid) {
        Alert.alert('Payment received', 'Thank you. Buyers will see this property once it is approved.');
      } else if (payment.message) {
        Alert.alert('Payment', payment.message);
      }
      await loadProperties();
    } catch (error) {
      Alert.alert('Could not start the payment', error?.response?.data?.message || 'Please try again.');
    }
  };

  // PG Management keeps its own PG record. Once it is on (free trial or a
  // paid plan) the button opens the PG; before that it opens the PG's Plan
  // screen, where the owner starts the free trial or pays for a plan in the app.
  const [openingPg, setOpeningPg] = useState(null);
  const openPgManagement = async (item) => {
    const listingId = item.id || item._id;
    const pg = pgByListing[listingId];
    if (pg?.approvalStatus === 'approved') {
      navigation.navigate('PgDashboard', { pgId: pg.id });
      return;
    }
    if (pg?.approvalStatus === 'revoked') {
      Alert.alert('PG Management is switched off', `${pg.reviewNote ? `Reason: ${pg.reviewNote}\n\n` : ''}Please contact Needs2U support to switch it on again.`);
      return;
    }
    setOpeningPg(listingId);
    try {
      const saved = pg || await pgApi.openForListing(listingId);
      setPgByListing((m) => ({ ...m, [listingId]: saved }));
      navigation.navigate('PgPlan', { pgId: saved.id });
    } catch (e) {
      Alert.alert('Could not open PG Management', errorText(e));
    } finally {
      setOpeningPg(null);
    }
  };
  // The button's look and words for each state.
  const pgButton = (item) => {
    const pg = pgByListing[item.id || item._id];
    switch (pg?.approvalStatus) {
      case 'approved': return { label: 'PG Management', icon: 'business-outline', bg: '#083281', fg: '#FFFFFF' };
      case 'revoked': return { label: 'PG Management switched off', icon: 'ban-outline', bg: '#E2E8F0', fg: '#475569' };
      default: return { label: 'PG Management · See plans', icon: 'ribbon-outline', bg: '#EEF2FB', fg: '#083281' };
    }
  };

  const handleDelete = (item) => {
    const propertyId = item.id || item._id;
    Alert.alert(
      t('rentalsmyprops_delete_title'),
      t('rentalsmyprops_delete_body').replace('{title}', item.title),
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('rentalsmyprops_delete'),
          style: 'destructive',
          onPress: async () => {
            const result = await deleteProperty(propertyId);
            if (result?.success === false) {
              Alert.alert(t('rentalsmyprops_delete_failed_title'), result.error || t('rentalsmyprops_delete_failed_body'));
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-white">
      {/* Header */}
      <View className="bg-white px-5 pt-3 pb-4 border-b border-slate-100 flex-row items-center justify-between">
        <View className="flex-row items-center">
          <BackButton onPress={() => navigation.goBack()} style={{ marginRight: 12 }} />
          <View>
            <Text className="text-xl font-black text-slate-900">{t('rentalsmyprops_title')}</Text>
            <Text className="text-xs text-slate-500 font-medium">{totalCount} {t('rentalsmyprops_listed')} {totalCount === 1 ? t('rentalsmyprops_property') : t('rentalsmyprops_properties')}</Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => navigation.navigate('RentalsPost')}
          className="bg-[#083281] flex-row items-center px-3.5 py-2 rounded-full shadow-sm"
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text className="text-white text-xs font-bold ml-1">{t('rentalsmyprops_post_new')}</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        onPress={() => navigation.navigate('Subscriptions', { section: 'rentals' })}
        className="flex-row items-center bg-white px-5 py-2.5 border-b border-slate-100"
        activeOpacity={0.7}
      >
        <Ionicons name="pricetags-outline" size={15} color="#083281" />
        <Text className="text-xs font-bold text-[#083281] ml-2 flex-1">See listing costs and plans</Text>
        <Ionicons name="chevron-forward" size={15} color="#64748B" />
      </TouchableOpacity>

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#083281']} />}
      >
        {/* KPI Strip */}
        <View className="flex-row px-4 pt-4 gap-2.5">
          <View className="flex-1 bg-white p-3 rounded-2xl border border-slate-100 shadow-sm">
            <View className="w-7 h-7 rounded-lg bg-primary/10 items-center justify-center mb-2">
              <Ionicons name="business-outline" size={15} color="#083281" />
            </View>
            <Text className="text-xl font-black text-slate-900 mb-0.5">{totalCount}</Text>
            <Text className="text-[11px] text-slate-500 font-semibold" numberOfLines={1}>{t('rentalsmyprops_total_listings')}</Text>
          </View>

          <View className="flex-1 bg-emerald-50/70 p-3 rounded-2xl border border-emerald-100">
            <View className="w-7 h-7 rounded-lg bg-emerald-600/10 items-center justify-center mb-2">
              <Ionicons name="checkmark-circle-outline" size={15} color="#059669" />
            </View>
            <Text className="text-xl font-black text-emerald-900 mb-0.5">{availableCount}</Text>
            <Text className="text-[11px] text-emerald-700 font-semibold" numberOfLines={1}>{t('rentalsmyprops_available')}</Text>
          </View>

          <View className="flex-1 bg-amber-50/70 p-3 rounded-2xl border border-amber-100">
            <View className="w-7 h-7 rounded-lg bg-amber-600/10 items-center justify-center mb-2">
              <Ionicons name="key-outline" size={15} color="#D97706" />
            </View>
            <Text className="text-xl font-black text-amber-900 mb-0.5">{rentedCount}</Text>
            <Text className="text-[11px] text-amber-700 font-semibold" numberOfLines={1}>{t('rentalsmyprops_rented_out')}</Text>
          </View>
        </View>

        {/* Filter Pills */}
        <View className="flex-row px-4 pt-3 pb-2 gap-2">
          <TouchableOpacity
            onPress={() => setStatusFilter('ALL')}
            className={`px-3.5 py-1.5 rounded-full border ${statusFilter === 'ALL' ? 'bg-[#083281] border-[#083281]' : 'bg-white border-slate-200'}`}
          >
            <Text className={`text-xs font-bold ${statusFilter === 'ALL' ? 'text-white' : 'text-slate-600'}`}>{t('rentalsmyprops_filter_all').replace('{count}', totalCount)}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setStatusFilter('AVAILABLE')}
            className={`px-3.5 py-1.5 rounded-full border ${statusFilter === 'AVAILABLE' ? 'bg-emerald-600 border-emerald-600' : 'bg-white border-slate-200'}`}
          >
            <Text className={`text-xs font-bold ${statusFilter === 'AVAILABLE' ? 'text-white' : 'text-slate-600'}`}>{t('rentalsmyprops_filter_active').replace('{count}', availableCount)}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setStatusFilter('RENTED')}
            className={`px-3.5 py-1.5 rounded-full border ${statusFilter === 'RENTED' ? 'bg-amber-600 border-amber-600' : 'bg-white border-slate-200'}`}
          >
            <Text className={`text-xs font-bold ${statusFilter === 'RENTED' ? 'text-white' : 'text-slate-600'}`}>{t('rentalsmyprops_filter_rented').replace('{count}', rentedCount)}</Text>
          </TouchableOpacity>
        </View>

        {/* Properties List */}
        <View className="px-4 py-2">
          {filteredProperties.length === 0 ? (
            <View className="bg-white rounded-3xl p-8 items-center justify-center my-6 border border-slate-100 shadow-sm">
              <View className="w-20 h-20 rounded-full bg-blue-50 items-center justify-center mb-4">
                <Ionicons name="home-outline" size={38} color="#083281" />
              </View>
              <Text className="text-lg font-black text-slate-900 text-center mb-1">
                {statusFilter === 'ALL' ? t('rentalsmyprops_empty_title') : (statusFilter === 'AVAILABLE' ? t('rentalsmyprops_empty_available') : t('rentalsmyprops_empty_rented'))}
              </Text>
              <Text className="text-xs text-slate-500 text-center px-4 leading-5 mb-6">
                {t('rentalsmyprops_empty_body')}
              </Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('RentalsPost')}
                className="bg-[#083281] px-6 py-3 rounded-2xl flex-row items-center shadow-sm"
                activeOpacity={0.8}
              >
                <Ionicons name="add-circle" size={20} color="#FFFFFF" />
                <Text className="text-white text-sm font-black ml-2">{t('rentalsmyprops_post_your_property')}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            filteredProperties.map((item) => {
              const propertyId = item.id || item._id;
              const isRented = !!item.isRented;
              const displayImage = getPropertyImage(item);

              return (
                <View
                  key={propertyId}
                  className="bg-white rounded-2xl mb-4 border border-slate-100 overflow-hidden shadow-sm"
                >
                  {/* Top Image + Status Badges */}
                  <View className="relative h-44 w-full bg-slate-100">
                    <Image
                      source={{ uri: displayImage }}
                      style={{ width: '100%', height: '100%' }}
                      contentFit="cover"
                      transition={200}
                    />
                    
                    {/* Verification Status Badge */}
                    <View className="absolute top-3 left-3 flex-row gap-1.5">
                      {item.rejected ? (
                        <View className="px-2.5 py-1 rounded-lg flex-row items-center bg-red-600">
                          <View className="w-1.5 h-1.5 rounded-full bg-white mr-1.5" />
                          <Text className="text-[11px] font-black text-white uppercase tracking-wider">{t('rentalsmyprops_rejected')}</Text>
                        </View>
                      ) : item.listingPayment === 'Pending' || planEnded(item) ? (
                        <View className="px-2.5 py-1 rounded-lg flex-row items-center bg-orange-600">
                          <View className="w-1.5 h-1.5 rounded-full bg-white mr-1.5" />
                          <Text className="text-[11px] font-black text-white uppercase tracking-wider">{planEnded(item) ? 'Plan ended' : 'Payment pending'}</Text>
                        </View>
                      ) : !item.verified ? (
                        <View className="px-2.5 py-1 rounded-lg flex-row items-center bg-yellow-500">
                          <View className="w-1.5 h-1.5 rounded-full bg-white mr-1.5" />
                          <Text className="text-[11px] font-black text-white uppercase tracking-wider">{t('rentalsmyprops_pending_review')}</Text>
                        </View>
                      ) : (
                        <View className={`px-2.5 py-1 rounded-lg flex-row items-center ${isRented ? 'bg-amber-600' : 'bg-emerald-600'}`}>
                          <View className="w-1.5 h-1.5 rounded-full bg-white mr-1.5" />
                          <Text className="text-[11px] font-black text-white uppercase tracking-wider">
                            {isRented ? t('rentalsmyprops_rented_out') : t('rentalsmyprops_live_active')}
                          </Text>
                        </View>
                      )}

                      {item.type && (
                        <View className="px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-sm">
                          <Text className="text-[11px] font-bold text-white">{item.type}</Text>
                        </View>
                      )}
                    </View>

                    {/* Price Tag Overlay */}
                    <View className="absolute bottom-3 right-3 bg-white/95 px-3 py-1.5 rounded-xl shadow-sm border border-slate-100">
                      <Text className="text-[10px] text-slate-500 font-semibold">{t('rentalsmyprops_rent_label')}</Text>
                      <Text className="text-base font-black text-[#083281]">
                        ₹{Number(item.price || 0).toLocaleString('en-IN')}<Text className="text-xs font-normal text-slate-500">{t('rentalsmyprops_per_month_short')}</Text>
                      </Text>
                    </View>
                  </View>

                  {/* Body Info */}
                  <View className="p-4">
                    <Text className="text-base font-bold text-slate-900 mb-1" numberOfLines={1}>
                      {item.title}
                    </Text>

                    <View className="flex-row items-center mb-3">
                      <Ionicons name="location-outline" size={14} color="#64748B" />
                      <Text className="text-xs text-slate-500 ml-1 flex-1 font-medium" numberOfLines={1}>
                        {item.location || t('rentalsdetail_default_location')}
                      </Text>
                    </View>

                    {/* Specifications Chip Row */}
                    <View className="flex-row items-center flex-wrap gap-2 pt-1 pb-3 border-b border-slate-100">
                      {item.bedrooms ? (
                        <View className="flex-row items-center bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                          <Ionicons name="bed-outline" size={13} color="#475569" />
                          <Text className="text-[11px] font-bold text-slate-700 ml-1.5">{bhkText(item)}</Text>
                        </View>
                      ) : null}

                      {item.bathrooms ? (
                        <View className="flex-row items-center bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                          <MaterialCommunityIcons name="shower" size={13} color="#475569" />
                          <Text className="text-[11px] font-bold text-slate-700 ml-1.5">{item.bathrooms} {t('rentalsmyprops_bath_suffix')}</Text>
                        </View>
                      ) : null}

                      {item.area ? (
                        <View className="flex-row items-center bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                          <Ionicons name="expand-outline" size={13} color="#475569" />
                          <Text className="text-[11px] font-bold text-slate-700 ml-1.5">{item.area}</Text>
                        </View>
                      ) : null}

                      {item.furnishing ? (
                        <View className="flex-row items-center bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                          <Text className="text-[11px] font-semibold text-slate-600">{item.furnishing}</Text>
                        </View>
                      ) : null}
                    </View>

                    {/* Running the PG itself: rooms, tenants, rent, attendance … */}
                    {!item.rejected && rentalTypeOf(item.type) === 'PG/Hostel' ? (
                      <TouchableOpacity
                        onPress={() => openPgManagement(item)}
                        disabled={!!openingPg}
                        style={{ backgroundColor: pgButton(item).bg }}
                        className="mt-3 py-2.5 rounded-xl flex-row items-center justify-center"
                        activeOpacity={0.7}
                      >
                        {openingPg === (item.id || item._id) ? <ActivityIndicator size="small" color={pgButton(item).fg} /> : <Ionicons name={pgButton(item).icon} size={15} color={pgButton(item).fg} />}
                        <Text style={{ color: pgButton(item).fg }} className="text-xs font-black ml-1.5">{pgButton(item).label}</Text>
                      </TouchableOpacity>
                    ) : null}

                    {/* What this listing owes, its plan and vacant beds. */}
                    {!item.rejected && rentalTypeOf(item.type) === 'PG/Hostel' ? (
                      <TouchableOpacity
                        onPress={() => navigation.navigate('RentalsVacancy', { propertyId: item.id || item._id })}
                        className="mt-3 bg-primary-light py-2.5 rounded-xl flex-row items-center justify-center"
                        activeOpacity={0.7}
                      >
                        <Ionicons name="bed-outline" size={15} color="#083281" />
                        <Text className="text-xs font-black text-[#083281] ml-1.5">
                          {item.listingPayment === 'Pending' ? `Pay ${inr(item.listingAmount)} for your plan` : planEnded(item) ? 'Renew your plan' : 'Plan and vacant beds'}
                        </Text>
                      </TouchableOpacity>
                    ) : !item.rejected && (item.listingPayment === 'Pending' || planEnded(item)) ? (
                      <TouchableOpacity
                        onPress={() => handlePay(item)}
                        className="mt-3 bg-[#083281] py-2.5 rounded-xl flex-row items-center justify-center"
                        activeOpacity={0.7}
                      >
                        <Ionicons name="card-outline" size={15} color="#FFFFFF" />
                        <Text className="text-xs font-black text-white ml-1.5">
                          {item.listingPayment === 'Pending' ? `Pay ${inr(item.listingAmount)} to send for review` : 'Plan ended: pay for this flat'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}

                    {/* Action Toolbar */}
                    <View className="flex-row items-center justify-between pt-3 gap-2">
                      <TouchableOpacity
                        onPress={() => navigation.navigate('RentalsEditProperty', { property: item })}
                        className="flex-1 bg-slate-100 py-2.5 rounded-xl flex-row items-center justify-center"
                        activeOpacity={0.7}
                      >
                        <Feather name="edit-2" size={14} color="#083281" />
                        <Text className="text-xs font-black text-[#083281] ml-1.5">{t('rentalsmyprops_edit')}</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => navigation.navigate('RentalsPropertyDetail', { id: propertyId, property: item })}
                        className="flex-1 bg-blue-50 py-2.5 rounded-xl flex-row items-center justify-center border border-blue-100"
                        activeOpacity={0.7}
                      >
                        <Ionicons name="eye-outline" size={15} color="#083281" />
                        <Text className="text-xs font-black text-[#083281] ml-1.5">{t('rentalsmyprops_preview')}</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => handleToggleStatus(item)}
                        className={`px-3 py-2.5 rounded-xl flex-row items-center justify-center border ${isRented ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'}`}
                        activeOpacity={0.7}
                      >
                        <Ionicons name={isRented ? 'checkmark-circle' : 'key'} size={15} color={isRented ? '#059669' : '#D97706'} />
                        <Text className={`text-xs font-black ml-1 ${isRented ? 'text-emerald-800' : 'text-amber-800'}`}>
                          {isRented ? t('rentalsmyprops_mark_live') : t('rentalsmyprops_rented')}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => handleDelete(item)}
                        className="w-10 h-10 bg-red-50 rounded-xl items-center justify-center border border-red-100"
                        activeOpacity={0.7}
                      >
                        <Ionicons name="trash-outline" size={16} color="#DC2626" />
                      </TouchableOpacity>
                    </View>

                    {/* Quick Inquiries Shortcut */}
                    <TouchableOpacity
                      onPress={() => navigation.navigate('RentalsChats', { propertyId: item.id || item._id })}
                      className="mt-3 bg-slate-50 p-2.5 rounded-xl flex-row items-center justify-between border border-slate-100"
                      activeOpacity={0.7}
                    >
                      <View className="flex-row items-center">
                        <Ionicons name="chatbubbles-outline" size={16} color="#083281" />
                        <Text className="text-xs font-bold text-slate-700 ml-2">{t('rentalsmyprops_leads_inquiries')}</Text>
                      </View>
                      <View className="flex-row items-center">
                        <Text className="text-xs font-semibold text-slate-400 mr-1">{t('rentalsmyprops_view_chats')}</Text>
                        <Ionicons name="chevron-forward" size={14} color="#94A3B8" />
                      </View>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
