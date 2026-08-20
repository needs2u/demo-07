import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, Image, StyleSheet, Alert, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import { useTabBarScrollHandler } from '../lib/useTabBarScrollHandler';
import ReanimatedAnimated from 'react-native-reanimated';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import CancelBookingModal from '../components/CancelBookingModal';

export const BookingsScreen: React.FC<RootStackScreenProps<'Bookings'>> = ({ navigation }) => {
  const { bookings, loadBookings, cancelBooking, addBookingTip } = useStore();
  const [activeTab, setActiveTab] = useState<'all' | 'ongoing' | 'completed'>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [tippingBookingId, setTippingBookingId] = useState<string | null>(null);
  const [customTip, setCustomTip] = useState<string>('');
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [bookingToCancel, setBookingToCancel] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const handleScroll = useTabBarScrollHandler();
  const { t } = useTranslation();

  const onRefresh = async () => {
    setRefreshing(true);
    await loadBookings();
    setRefreshing(false);
  };

  React.useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const openCancelModal = (bookingId: string) => {
    setBookingToCancel(bookingId);
    setCancelModalVisible(true);
  };

  const handleCancelConfirm = async (reason: string) => {
    if (!bookingToCancel) return;
    setIsCancelling(true);
    try {
      await cancelBooking(bookingToCancel, reason);
      setCancelModalVisible(false);
      setBookingToCancel(null);
      Alert.alert('Success', 'Booking cancelled successfully.');
    } catch (err) {
      Alert.alert('Error', 'Failed to cancel booking.');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleAddTip = async (bookingId: string, amount: number) => {
    try {
      await addBookingTip(bookingId, amount);
      Alert.alert('Success', `Added ₹${amount} tip to the booking!`);
      setTippingBookingId(null);
      setCustomTip('');
    } catch (err) {
      Alert.alert('Error', 'Failed to add tip.');
    }
  };

  const handleDownloadInvoice = async (booking: any) => {
    try {
      const hasTracking = booking.workerStartLat && booking.lat;
      const mapUrl = hasTracking 
        ? `https://staticmap.openstreetmap.de/staticmap.php?center=${(booking.workerStartLat + booking.lat)/2},${(booking.workerStartLng + booking.lng)/2}&zoom=12&size=600x200&markers=${booking.workerStartLat},${booking.workerStartLng},lightblue-pushpin|${booking.lat},${booking.lng},red-pushpin`
        : '';
      
      const trackingHtml = hasTracking ? `
        <div style="margin-top: 20px; margin-bottom: 20px;">
          <img src="${mapUrl}" style="width: 100%; height: 150px; object-fit: cover; border-radius: 8px; border: 1px solid #ddd;" />
        </div>
        <div style="margin-bottom: 20px; font-size: 13px; display: flex; justify-content: space-between; background: #f8fafc; padding: 15px; border-radius: 8px;">
          <div style="width: 48%;">
            <span style="color: #666; font-size: 11px;">Partner Start Location</span><br/>
            <strong>${booking.workerStartAddress || 'Unknown Location'}</strong><br/>
            <span style="color: #666; font-size: 11px;">${booking.startedAt ? new Date(booking.startedAt).toLocaleString() : 'Time N/A'}</span>
          </div>
          <div style="width: 48%; text-align: right;">
            <span style="color: #666; font-size: 11px;">Customer Location</span><br/>
            <strong>${typeof booking.address === 'object' ? `${booking.address.street || ''}, ${booking.address.city || ''}` : booking.address}</strong><br/>
            <span style="color: #666; font-size: 11px;">${booking.completedAt ? new Date(booking.completedAt).toLocaleString() : 'Time N/A'}</span>
          </div>
        </div>
      ` : '';

      const htmlContent = `
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
            <style>
              body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 20px; color: #333; }
              .header { text-align: center; border-bottom: 2px solid #083281; padding-bottom: 20px; margin-bottom: 20px; }
              .logo { font-size: 24px; font-weight: bold; color: #083281; }
              .title { font-size: 18px; color: #666; margin-top: 5px; }
              .details-container { margin-bottom: 30px; }
              .detail-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #eee; }
              .detail-label { font-weight: bold; color: #555; }
              .detail-value { color: #222; }
              .total-row { display: flex; justify-content: space-between; padding: 15px 0; border-top: 2px solid #333; margin-top: 20px; font-size: 18px; font-weight: bold; }
              .footer { text-align: center; margin-top: 50px; color: #888; font-size: 12px; }
            </style>
          </head>
          <body>
            <div class="header">
              <div class="logo">Needs2U Services</div>
              <div class="title">Service Invoice / Receipt</div>
            </div>
            
            <div class="details-container">
              <div class="detail-row">
                <span class="detail-label">Booking ID:</span>
                <span class="detail-value">${booking.id}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Date:</span>
                <span class="detail-value">${booking.date} at ${booking.time}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Service:</span>
                <span class="detail-value">${booking.subcategoryId?.name || booking.serviceName || 'Service'}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Worker:</span>
                <span class="detail-value">${booking.workerId?.name || 'Assigned Worker'}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Payment Method:</span>
                <span class="detail-value">${booking.paymentMethod}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Status:</span>
                <span class="detail-value">${booking.status}</span>
              </div>
            </div>

            ${trackingHtml}

            <div class="details-container" style="margin-top: 20px; margin-bottom: 0px;">
              <div class="detail-row">
                <span class="detail-label">Service Cost (${booking.chargesType === 'Exclusive' ? 'Base Price' : 'Includes Taxes & Fees'}):</span>
                <span class="detail-value">₹${booking.chargesType === 'Exclusive' ? (booking.baseAmount || booking.amount) : booking.amount}</span>
              </div>
              ${(booking.insuranceFee || 0) > 0 ? `
              <div class="detail-row" style="font-size: 14px; color: #666; border: none; padding: 4px 0;">
                <span class="detail-label">Insurance Fee:</span>
                <span class="detail-value">₹${booking.insuranceFee}</span>
              </div>
              ` : ''}
              ${booking.gstAmount !== undefined && booking.gstAmount > 0 ? `
              <div class="detail-row" style="font-size: 14px; color: #666; border: none; padding: 4px 0;">
                <span class="detail-label">GST:</span>
                <span class="detail-value">₹${booking.gstAmount}</span>
              </div>
              ` : ''}
              ${booking.convenienceFee !== undefined && booking.convenienceFee > 0 ? `
              <div class="detail-row" style="font-size: 14px; color: #666; border: none; padding: 4px 0;">
                <span class="detail-label">Convenience Fee:</span>
                <span class="detail-value">₹${booking.convenienceFee}</span>
              </div>
              ` : ''}
            </div>

            <div class="total-row">
              <span>Total Amount Paid:</span>
              <span>₹${booking.amount}</span>
            </div>

            <div class="footer">
              <p>Thank you for choosing Needs2U Services!</p>
              <p>If you have any questions, please contact our support.</p>
            </div>
          </body>
        </html>
      `;

      const { uri } = await Print.printToFileAsync({ html: htmlContent });
      
      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(uri, {
          UTI: '.pdf',
          mimeType: 'application/pdf',
          dialogTitle: 'Download Invoice',
        });
      } else {
        Alert.alert('Success', `Invoice generated at: ${uri}`);
      }
    } catch (error) {
      console.error('PDF Error:', error);
      Alert.alert('Error', 'Failed to generate invoice.');
    }
  };

  const filteredBookings = bookings.filter((b) => {
    if (activeTab === 'ongoing') return ['Pending', 'Accepted', 'Enroute', 'Arrived', 'InProgress', 'PaymentPending', 'Ongoing'].includes(b.status);
    if (activeTab === 'completed') return b.status === 'Completed';
    return true; // 'all'
  });

  const renderStatusBadge = (status: string) => {
    let bg = '#F1F5F9';
    let border = '#E2E8F0';
    let text = '#475569';
    
    if (status === 'Completed') {
      bg = '#ECFDF5';
      border = '#D1FAE5';
      text = '#047857';
    } else if (status === 'Ongoing' || status === 'InProgress' || status === 'Accepted' || status === 'Arrived') {
      bg = '#FFFBEB';
      border = '#FDE68A';
      text = '#D97706';
    } else if (status === 'Cancelled' || status === 'Expired') {
      bg = '#FEF2F2';
      border = '#FEE2E2';
      text = '#DC2626';
    } else if (status === 'Pending') {
      bg = '#EFF6FF';
      border = '#DBEAFE';
      text = '#2563EB';
    }

    return (
      <View style={{
        backgroundColor: bg,
        borderColor: border,
        borderWidth: 1,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
      }}>
        <Text style={{
          color: text,
          fontSize: 10,
          fontWeight: '500',
          textTransform: 'uppercase',
          letterSpacing: 0.5,
        }}>
          {t(status) || status}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-[#F8FAFC]" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="bg-white px-5 py-4 border-b border-slate-100">
        <Text className="text-slate-800 font-semibold text-lg">{t('my_bookings')}</Text>
      </View>

      {/* Tabs */}
      <View className="bg-white py-3 px-5 border-b border-slate-100 flex-row">
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'all' && styles.activeTab]}
          onPress={() => setActiveTab('all')}
        >
          <Text style={[styles.tabBtnText, activeTab === 'all' && styles.activeTabText]}>
            {t('all_tab')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'ongoing' && styles.activeTab]}
          onPress={() => setActiveTab('ongoing')}
        >
          <Text style={[styles.tabBtnText, activeTab === 'ongoing' && styles.activeTabText]}>
            {t('ongoing_tab')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'completed' && styles.activeTab]}
          onPress={() => setActiveTab('completed')}
        >
          <Text style={[styles.tabBtnText, activeTab === 'completed' && styles.activeTabText]}>
            {t('completed_tab')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Bookings List */}
      <ReanimatedAnimated.FlatList
        data={filteredBookings}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        refreshing={refreshing}
        onRefresh={onRefresh}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        ListEmptyComponent={
          <View className="items-center justify-center py-24">
            <LucideIcon name="CalendarDays" size={44} color="#94a3b8" className="mb-3" />
            <Text className="text-slate-400 font-medium text-sm">{t('no_bookings_found')}</Text>
          </View>
        }
        renderItem={({ item }) => {
          let accentColor = '#3B82F6';
          if (item.status === 'Completed') accentColor = '#10B981';
          else if (item.status === 'Ongoing' || item.status === 'InProgress' || item.status === 'Accepted' || item.status === 'Arrived') accentColor = '#F59E0B';
          else if (item.status === 'Cancelled' || item.status === 'Expired') accentColor = '#EF4444';

          return (
            <View 
              className="bg-white rounded-2xl p-5 mb-4 overflow-hidden"
              style={[styles.bookingCard, { borderLeftWidth: 4, borderLeftColor: accentColor }]}
            >
              {/* Header info */}
              <View className="flex-row justify-between items-start border-b border-slate-100/60 pb-3 mb-4.5">
                <View className="flex-1 pr-4" style={{ flexShrink: 1, overflow: 'hidden' }}>
                  <Text className="text-slate-800 font-medium text-base" numberOfLines={1}>
                    {t(item.subcategoryId?.name || item.serviceName) || item.subcategoryId?.name || 'Service'}
                  </Text>
                  <Text className="text-slate-400 text-[10px] mt-1">ID: {item.id}</Text>
                </View>
                {renderStatusBadge(item.status)}
              </View>

              {/* Helper profile container */}
              <View style={{
                backgroundColor: '#F8FAFC',
                borderRadius: 12,
                padding: 12,
                flexDirection: 'row',
                alignItems: 'center',
                marginBottom: 12,
                borderWidth: 1,
                borderColor: '#F1F5F9',
              }}>
                {item.worker?.avatar && item.worker.avatar.startsWith('http') ? (
                  <Image 
                    source={{ uri: item.worker.avatar }} 
                    style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#E2E8F0', marginRight: 10 }} 
                  />
                ) : (
                  <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#E0E7FF', alignItems: 'center', justifyContent: 'center', marginRight: 10 }}>
                    <Text style={{ fontSize: 18 }}>{item.worker?.avatar || '👨‍🔧'}</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={{ color: '#334155', fontSize: 13, fontWeight: '600' }}>{item.workerId?.name || 'Pending Assignment'}</Text>
                  <Text style={{ color: '#64748b', fontSize: 11, marginTop: 2 }}>
                    {item.workerId ? t(item.workerId.profession || 'Partner') : 'Searching for partner...'}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ color: '#083281', fontSize: 14, fontWeight: '700' }}>₹{item.amount}</Text>
                  <Text style={{ color: '#94a3b8', fontSize: 10, marginTop: 2 }}>{t(item.paymentMethod) || item.paymentMethod}</Text>
                </View>
              </View>

              {/* Date Time info */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16, paddingHorizontal: 4, flexWrap: 'wrap' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <LucideIcon name="Calendar" size={14} color="#3B82F6" />
                  <Text style={{ color: '#475569', fontSize: 12, fontWeight: '500', marginLeft: 6 }}>{item.date}</Text>
                </View>
                <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: '#CBD5E1' }} />
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <LucideIcon name="Clock" size={14} color="#10B981" />
                  <Text style={{ color: '#475569', fontSize: 12, fontWeight: '500', marginLeft: 6 }}>{item.time}</Text>
                </View>
                {item.startedAt && (
                  <>
                    <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: '#CBD5E1' }} />
                    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#EFF6FF', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 }}>
                      <LucideIcon name="Play" size={11} color="#083281" />
                      <Text style={{ color: '#083281', fontSize: 11, fontWeight: '700', marginLeft: 4 }}>
                        Started {new Date(item.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}
                      </Text>
                    </View>
                  </>
                )}
              </View>

            {/* Bottom Actions based on status */}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {['Ongoing', 'InProgress', 'In Progress', 'WorkStarted', 'JobStarted', 'Started', 'Accepted', 'Enroute', 'Arrived'].includes(item.status) && (
                <TouchableOpacity 
                  style={[styles.primaryActionBtn, { flex: 1 }]}
                  onPress={() => navigation.navigate('LiveTracking', { bookingId: item.id })}
                >
                  <Text style={styles.primaryActionText}>{t('track_location') || 'Track Location'}</Text>
                </TouchableOpacity>
              )}
              {item.status === 'Completed' && (
                <View style={{ flexDirection: 'row', gap: 10, flex: 1 }}>
                  {!item.rating && (
                    <TouchableOpacity 
                      style={[styles.rateActionBtn, { flex: 1 }]}
                      onPress={() => navigation.navigate('BookingCompleted', { bookingId: item.id })}
                    >
                      <Text style={styles.rateActionText}>{t('rate_service')}</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity 
                    style={[styles.secondaryActionBtn, { flex: 1 }]}
                    onPress={() => handleDownloadInvoice(item)}
                  >
                    <Text style={styles.secondaryActionText}>Invoice (PDF)</Text>
                  </TouchableOpacity>
                </View>
              )}
              {item.status === 'Pending' && (
                <View style={{ flexDirection: 'row', gap: 10, flex: 1 }}>
                  <TouchableOpacity 
                    style={[styles.primaryActionBtn, { flex: 1 }]}
                    onPress={() => navigation.navigate('LiveTracking', { bookingId: item.id })}
                  >
                    <Text style={styles.primaryActionText}>View Search</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={[styles.cancelActionBtn, { flex: 1 }]}
                    onPress={() => openCancelModal(item.id)}
                  >
                    <Text style={styles.cancelActionText}>{t('cancel') || 'Cancel'}</Text>
                  </TouchableOpacity>
                </View>
              )}
              {item.workerId ? (
                <TouchableOpacity 
                  style={[styles.secondaryActionBtn, { flex: 1 }]}
                  onPress={() => navigation.navigate('WorkerDetails', { workerId: item.workerId._id || item.workerId })}
                >
                  <Text style={styles.secondaryActionText}>{t('view_partner_profile')}</Text>
                </TouchableOpacity>
              ) : (
                <View style={[styles.disabledActionBtn, { flex: 1 }]}>
                  <Text style={styles.disabledActionText}>Waiting for Partner...</Text>
                </View>
              )}
            </View>

            {/* Tip Boost Section for Pending Jobs */}
            {item.status === 'Pending' && (
              <View className="mt-4 pt-4 border-t border-slate-100/80">
                <View className="flex-row items-center justify-between mb-3">
                  <Text className="text-slate-600 font-medium text-xs">Boost Priority Tip</Text>
                  <Text className="text-amber-600 text-[10px] font-medium">100% goes to the worker</Text>
                </View>
                
                {tippingBookingId === item.id ? (
                  <View className="flex-row items-center gap-2">
                    <TouchableOpacity
                      onPress={() => handleAddTip(item.id, 20)}
                      className="bg-amber-500/5 border border-amber-500/15 px-3 py-2 rounded-xl flex-1 items-center"
                    >
                      <Text className="text-amber-800 font-semibold text-xs">+₹20</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleAddTip(item.id, 50)}
                      className="bg-amber-500/5 border border-amber-500/15 px-3 py-2 rounded-xl flex-1 items-center"
                    >
                      <Text className="text-amber-800 font-semibold text-xs">+₹50</Text>
                    </TouchableOpacity>
                    <View className="flex-row items-center border border-slate-200 rounded-xl px-2 h-9 flex-1">
                      <Text className="text-slate-400 text-xs font-semibold mr-1">₹</Text>
                      <TextInput 
                        placeholder="Custom"
                        keyboardType="number-pad"
                        value={customTip}
                        onChangeText={setCustomTip}
                        className="flex-1 p-0 text-xs font-medium text-slate-700 h-full"
                      />
                    </View>
                    <TouchableOpacity
                      onPress={() => {
                        const amt = parseInt(customTip, 10);
                        if (!isNaN(amt) && amt > 0) handleAddTip(item.id, amt);
                      }}
                      className="bg-amber-500 px-3 h-9 rounded-xl items-center justify-center"
                    >
                      <LucideIcon name="Check" size={16} color="white" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setTippingBookingId(null)}
                      className="p-2"
                    >
                      <LucideIcon name="X" size={16} color="#94a3b8" />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    onPress={() => setTippingBookingId(item.id)}
                    className="bg-amber-50/50 border border-amber-200/60 py-2 rounded-xl items-center flex-row justify-center active:scale-98"
                  >
                    <LucideIcon name="Zap" size={13} color="#d97706" className="mr-1.5 fill-amber-500" />
                    <Text className="text-amber-700 font-medium text-xs">Add Tip for faster response</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        );
      }}
      />

      <CancelBookingModal
        visible={cancelModalVisible}
        onClose={() => {
          setCancelModalVisible(false);
          setBookingToCancel(null);
        }}
        onConfirm={handleCancelConfirm}
        isLoading={isCancelling}
      />

    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  tabBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 9999,
    marginRight: 8,
    backgroundColor: '#F1F5F9',
  },
  activeTab: {
    backgroundColor: '#083281',
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#475569',
  },
  activeTabText: {
    color: '#ffffff',
  },
  bookingCard: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 3,
    borderColor: '#F1F5F9',
    borderWidth: 1,
  },
  primaryActionBtn: {
    backgroundColor: '#083281',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryActionText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '500',
  },
  secondaryActionBtn: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryActionText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '500',
  },
  cancelActionBtn: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FEE2E2',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelActionText: {
    color: '#EF4444',
    fontSize: 12,
    fontWeight: '500',
  },
  rateActionBtn: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rateActionText: {
    color: '#D97706',
    fontSize: 12,
    fontWeight: '500',
  },
  disabledActionBtn: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.8,
  },
  disabledActionText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '500',
  },
});

export default BookingsScreen;
