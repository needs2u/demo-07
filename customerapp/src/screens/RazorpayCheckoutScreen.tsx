import React, { useRef, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, ActivityIndicator, Alert, DeviceEventEmitter, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { useNavigation, useRoute } from '@react-navigation/native';
import { SOCKET_URL } from '../api/client';
import { LucideIcon } from '../components/LucideIcon';

export const RazorpayCheckoutScreen = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { amount, bookingId, onPaymentSuccess } = route.params || {};
  
  const webViewRef = useRef<WebView>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const key_id = process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID;
  // A missing amount/bookingId/key must not silently fall back to placeholder
  // values — that would open a real Razorpay checkout for the wrong amount,
  // or one that can never be tied back to the booking it was meant to pay for.
  const configError = !key_id
    ? 'Payment is not configured (missing Razorpay key). Please contact support.'
    : !amount || amount <= 0
    ? 'Invalid payment amount. Please go back and try again.'
    : !bookingId
    ? 'This checkout is not linked to a booking. Please go back and try again.'
    : null;

  const webViewUrl = `${SOCKET_URL}/public/checkout.html?amount=${amount}&bookingId=${bookingId}&key_id=${key_id}`;

  const onMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.event === 'payment.success') {
        Alert.alert('Success', 'Payment completed successfully!', [
          { text: 'OK', onPress: () => {
              if (onPaymentSuccess) onPaymentSuccess(data.paymentId);
              DeviceEventEmitter.emit(`PAYMENT_SUCCESS_${bookingId}`, data.paymentId);
              if (navigation.canGoBack()) navigation.goBack();
          }}
        ]);
      } else if (data.event === 'payment.failed') {
        Alert.alert('Payment Failed', data.error || 'There was an issue processing your payment.');
        if (navigation.canGoBack()) navigation.goBack();
      } else if (data.event === 'payment.cancelled') {
        // User cancelled, just go back quietly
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
      
      {configError ? (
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
  container: { flex: 1, backgroundColor: '#f8fafc' },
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
