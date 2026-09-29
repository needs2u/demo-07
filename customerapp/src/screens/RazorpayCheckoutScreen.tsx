import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, ActivityIndicator, Alert, DeviceEventEmitter, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { useNavigation, useRoute } from '@react-navigation/native';
import apiClient, { SOCKET_URL } from '../api/client';
import { LucideIcon } from '../components/LucideIcon';
import { useStore } from '../store/useStore';

export const RazorpayCheckoutScreen = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { amount, bookingId, onPaymentSuccess } = route.params || {};

  const webViewRef = useRef<WebView>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [keyId, setKeyId] = useState<string | null>(null);
  const [keyLoading, setKeyLoading] = useState(true);

  // The public Razorpay key_id is fetched from the backend rather than baked
  // into the app via an EXPO_PUBLIC_* build-time env var — this app has none
  // set, so a build-time key would always be missing regardless of what the
  // backend's own .env has configured. The key_id is not secret (only
  // RAZORPAY_KEY_SECRET is), so serving it from /api/razorpay/key is safe.
  useEffect(() => {
    let cancelled = false;
    apiClient.get('/razorpay/key')
      .then((res) => {
        if (!cancelled) setKeyId(res.data?.keyId || null);
      })
      .catch(() => {
        if (!cancelled) setKeyId(null);
      })
      .finally(() => {
        if (!cancelled) setKeyLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  // A missing amount/bookingId/key must not silently fall back to placeholder
  // values — that would open a real Razorpay checkout for the wrong amount,
  // or one that can never be tied back to the booking it was meant to pay for.
  const configError = keyLoading
    ? null
    : !keyId
    ? 'Payment is not configured (missing Razorpay key). Please contact support.'
    : !amount || amount <= 0
    ? 'Invalid payment amount. Please go back and try again.'
    : !bookingId
    ? 'This checkout is not linked to a booking. Please go back and try again.'
    : null;

  // Razorpay shows its own "enter your phone number" step before the UPI apps
  // unless checkout is prefilled with a real contact (the page used to send a
  // dummy 9999999999, which Razorpay rejects), so pass the signed-in
  // customer's own details through to checkout.html.
  const user = useStore((state) => state.user);
  const phoneDigits = String(user?.phone || '').replace(/\D/g, '');
  const contact = phoneDigits.length === 10 ? `+91${phoneDigits}` : phoneDigits.length > 10 ? `+${phoneDigits}` : '';
  const prefillParams = [
    ['name', user?.name],
    ['email', user?.email],
    ['contact', contact],
  ]
    .filter(([, value]) => value)
    .map(([key, value]) => `&${key}=${encodeURIComponent(String(value))}`)
    .join('');

  const webViewUrl = `${SOCKET_URL}/public/checkout.html?amount=${amount}&bookingId=${bookingId}&key_id=${keyId}${prefillParams}`;

  const onMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.event === 'payment.success') {
        // Used to gate this behind an Alert.alert requiring a manual "OK"
        // tap before doing anything — that meant the booking-creation call
        // (triggered by the PAYMENT_SUCCESS_ event below, on the screen this
        // goes back to) didn't even start until the user noticed and tapped
        // the alert, stacking on top of the API call's own latency and
        // making the return trip to the booking screen feel stuck/broken.
        // Proceeding immediately removes that dead time; the calling
        // screen's own loading state (see BookingScreen/CartScreen
        // executeFinalBooking) already gives the user feedback from here on.
        if (onPaymentSuccess) onPaymentSuccess(data.paymentId);
        // The booking is only ever created after this fires (see each
        // screen's PAYMENT_SUCCESS_ listener) — passing the full
        // signed proof lets the backend verify it independently and
        // mark the booking Paid at creation, instead of trusting a
        // bare paymentId or patching a booking that may not exist yet.
        DeviceEventEmitter.emit(`PAYMENT_SUCCESS_${bookingId}`, {
          paymentId: data.paymentId,
          orderId: data.orderId,
          signature: data.signature,
        });
        if (navigation.canGoBack()) navigation.goBack();
      } else if (data.event === 'payment.failed') {
        DeviceEventEmitter.emit(`PAYMENT_FAILED_${bookingId}`, data.error);
        Alert.alert('Payment Failed', data.error || 'There was an issue processing your payment.');
        if (navigation.canGoBack()) navigation.goBack();
      } else if (data.event === 'payment.cancelled') {
        // User cancelled, just go back quietly
        DeviceEventEmitter.emit(`PAYMENT_CANCELLED_${bookingId}`);
        if (navigation.canGoBack()) navigation.goBack();
      }
    } catch (e) {
      console.log('WebView Message Error:', e);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <LucideIcon name="ChevronLeft" size={24} color="#1e293b" />
        </TouchableOpacity>
        <Text style={styles.title}>Secure Checkout</Text>
      </View>
      
      {keyLoading ? (
        <ActivityIndicator size="large" color="#3b82f6" style={styles.loader} />
      ) : configError ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{configError}</Text>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.errorBackBtn}>
            <Text style={styles.errorBackBtnText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <WebView
          ref={webViewRef}
          source={{ uri: webViewUrl }}
          style={styles.webview}
          onMessage={onMessage}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          originWhitelist={['*']}
          onShouldStartLoadWithRequest={(request) => {
            const url = request.url;
            if (url.startsWith('upi://') || url.startsWith('paytmmp://') || url.startsWith('tez://') || url.startsWith('phonepe://') || url.startsWith('intent://')) {
              Linking.openURL(url).catch(() => {
                Alert.alert('Error', 'Could not open the payment app. Please make sure it is installed.');
              });
              return false;
            }
            return true;
          }}
          startInLoadingState={true}
          renderLoading={() => <ActivityIndicator size="large" color="#3b82f6" style={styles.loader} />}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    backgroundColor: 'white'
  },
  backBtn: { padding: 8, marginRight: 16 },
  title: { color: '#1e293b', fontSize: 18, fontWeight: 'bold' },
  webview: { flex: 1, backgroundColor: '#f8fafc' },
  loader: { position: 'absolute', top: '50%', left: '50%', marginLeft: -18, marginTop: -18 },
  errorContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  errorText: { color: '#dc2626', fontSize: 15, fontWeight: '600', textAlign: 'center', marginBottom: 20 },
  errorBackBtn: { backgroundColor: '#083281', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
  errorBackBtnText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
});

export default RazorpayCheckoutScreen;
