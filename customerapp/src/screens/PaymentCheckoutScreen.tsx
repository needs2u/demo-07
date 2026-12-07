import { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, ActivityIndicator, Alert, DeviceEventEmitter, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { useNavigation, useRoute } from '@react-navigation/native';
import apiClient from '../api/client';
import { BackButton } from '../components/BackButton';

// Online payment through Razorpay. The server makes the Razorpay order
// (POST /pay/session, which knows who is paying from the sign-in) and gives
// back its checkout page, shown here. When the customer has paid, Razorpay
// sends the page to the server's /pay/return, which checks the payment with
// Razorpay and posts payment.success / payment.failed / payment.cancelled
// back here (closing the checkout posts payment.cancelled).
//
// Params: amount (paise); bookingId, the key the calling screen listens on
// (PAYMENT_SUCCESS_<bookingId> and so on); purpose 'wallet' for a wallet
// top-up; billBookingId to pay a finished booking's bill (the server then
// charges what the booking still owes); rentalPropertyId, with rentalPlanId if
// it is paying for a plan, to pay for a rental listing (the server then charges
// what the listing costs); pgId with pgPlanId to pay for a PG Management plan
// (the server then charges what the plan costs).
const UPI_APP_LINK = /^(upi|intent|tez|gpay|phonepe|paytmmp|bhim|credpay):/i;
const WebViewComp: any = WebView;

export const PaymentCheckoutScreen = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { amount, bookingId, purpose, billBookingId, rentalPropertyId, rentalPlanId, pgId, pgPlanId, onPaymentSuccess } = route.params || {};

  const webViewRef = useRef<any>(null);
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Only the first message counts (a page reload could send it again).
  const finished = useRef(false);

  // A missing amount/bookingId must not silently fall back to placeholder
  // values — that would start a payment for the wrong amount, or one that
  // can never be tied back to the booking it was meant to pay for.
  const paramError = !bookingId
    ? 'This checkout is not linked to a booking. Please go back and try again.'
    : !billBookingId && (!amount || amount <= 0)
    ? 'Invalid payment amount. Please go back and try again.'
    : null;

  useEffect(() => {
    if (paramError) return;
    let cancelled = false;
    apiClient.post('/pay/session', { amount: Math.round(Number(amount) || 0), purpose, billBookingId, rentalPropertyId, rentalPlanId, pgId, pgPlanId })
      .then((res) => {
        if (cancelled) return;
        if (res.data?.paymentUrl) setPaymentUrl(res.data.paymentUrl);
        else setLoadError('Could not start the payment. Please try again.');
      })
      .catch((error) => {
        if (!cancelled) setLoadError(error?.response?.data?.message || 'Could not start the payment. Please check your connection and try again.');
      });
    return () => { cancelled = true; };
  }, [amount, purpose, billBookingId, rentalPropertyId, rentalPlanId, pgId, pgPlanId, paramError]);

  const onMessage = (event: any) => {
    let data: any;
    try {
      data = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    if (finished.current || !['payment.success', 'payment.failed', 'payment.cancelled'].includes(data?.event)) return;
    finished.current = true;
    if (data.event === 'payment.success') {
      // Proceeds at once: the calling screen's own loading state (see
      // BookingScreen/CartScreen executeFinalBooking) gives the user
      // feedback from here on.
      if (onPaymentSuccess) onPaymentSuccess(data.paymentId);
      // The booking is only ever created after this fires (see each
      // screen's PAYMENT_SUCCESS_ listener). The server confirms the
      // payment with Razorpay again when it makes the booking; nothing here is
      // taken on trust.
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
    } else {
      // User cancelled, just go back quietly
      DeviceEventEmitter.emit(`PAYMENT_CANCELLED_${bookingId}`);
      if (navigation.canGoBack()) navigation.goBack();
    }
  };

  // Leaving before paying counts as cancelling.
  const goBack = () => {
    if (!finished.current) {
      finished.current = true;
      DeviceEventEmitter.emit(`PAYMENT_CANCELLED_${bookingId}`);
    }
    navigation.goBack();
  };
  useEffect(() => () => {
    if (!finished.current && bookingId) DeviceEventEmitter.emit(`PAYMENT_CANCELLED_${bookingId}`);
  }, [bookingId]);

  const error = paramError || loadError;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <BackButton onPress={goBack} style={{ marginRight: 16 }} />
        <Text style={styles.title}>Secure Checkout</Text>
      </View>

      {error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={goBack} style={styles.errorBackBtn}>
            <Text style={styles.errorBackBtnText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      ) : !paymentUrl ? (
        <ActivityIndicator size="large" color="#3b82f6" style={styles.loader} />
      ) : (
        <WebViewComp
          ref={webViewRef}
          source={{ uri: paymentUrl }}
          style={styles.webview}
          onMessage={onMessage}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          originWhitelist={['*']}
          onShouldStartLoadWithRequest={(request: any) => {
            // UPI apps (GPay, PhonePe, Paytm, BHIM…) are opened outside the
            // WebView; the payment page waits for them and then goes on.
            if (UPI_APP_LINK.test(request.url)) {
              Linking.openURL(request.url).catch(() => {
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
  title: { color: '#1e293b', fontSize: 18, fontWeight: 'bold' },
  webview: { flex: 1, backgroundColor: '#f8fafc' },
  loader: { position: 'absolute', top: '50%', left: '50%', marginLeft: -18, marginTop: -18 },
  errorContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  errorText: { color: '#dc2626', fontSize: 15, fontWeight: '600', textAlign: 'center', marginBottom: 20 },
  errorBackBtn: { backgroundColor: '#083281', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
  errorBackBtnText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
});

export default PaymentCheckoutScreen;
