import React, { useRef, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { RootStackScreenProps } from '../navigation/types';
import { SOCKET_URL } from '../api/client';
import { useStore } from '../store/useStore';
import { LucideIcon } from '../components/LucideIcon';

export const InAppCallScreen: React.FC<RootStackScreenProps<'InAppCall'>> = ({ route, navigation }) => {
  const { targetId, bookingId } = route.params;
  const { user } = useStore();
  const webViewRef = useRef<WebView>(null);
  const [hasPermission, setHasPermission] = useState(false);
  const [callEnded, setCallEnded] = useState(false);

  // Identity logic: Use userId if calling as user
  const identity = `user_${user?.id}`;
  const target = targetId ? `worker_${targetId}` : '';

  const webViewUrl = `${SOCKET_URL}/public/call.html?identity=${identity}&target=${target}&bookingId=${bookingId}&role=customer`;

  const onMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.event === 'callEnded') {
        setCallEnded(true);
        setTimeout(() => {
          if (navigation.canGoBack()) navigation.goBack();
        }, 1500);
      }
    } catch (e) {
      console.log('WebView Message Error:', e);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <LucideIcon name="ArrowLeft" size={24} color="#ffffff" />
        </TouchableOpacity>
        <Text style={styles.title}>Secure Call</Text>
      </View>
      
      {!callEnded ? (
        <WebView
          ref={webViewRef}
          source={{ uri: webViewUrl }}
          style={styles.webview}
          onMessage={onMessage}
          allowsInlineMediaPlayback={true}
          mediaPlaybackRequiresUserAction={false}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          originWhitelist={['*']}
          startInLoadingState={true}
          renderLoading={() => <ActivityIndicator size="large" color="#2CA01C" style={styles.loader} />}
        />
      ) : (
        <View style={styles.endedContainer}>
          <Text style={styles.endedText}>Call Ended</Text>
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  backBtn: {
    padding: 8,
    marginRight: 16,
  },
  title: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  webview: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  loader: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -18,
    marginTop: -18,
  },
  endedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  endedText: {
    color: '#94a3b8',
    fontSize: 20,
    fontWeight: 'bold',
  },
});

export default InAppCallScreen;
