import React, { useRef, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { SOCKET_URL } from '../lib/api';
import { useWorkerStore } from '../store/workerStore';
import { ChevronLeftIcon } from '../components/CustomIcons';
import { COLORS } from '../theme/colors';

type Props = {
  targetId: string;
  bookingId: string;
  onBack: () => void;
};

export const InAppCallScreen: React.FC<Props> = ({ targetId, bookingId, onBack }) => {
  const { worker } = useWorkerStore();
  const webViewRef = useRef<any>(null);
  const [callEnded, setCallEnded] = useState(false);

  // Identity logic: Use workerId if calling as worker
  const identity = `worker_${(worker as any)?.id || (worker as any)?._id || ''}`;
  const target = targetId ? `user_${targetId}` : '';

  const webViewUrl = `${SOCKET_URL}/public/call.html?identity=${identity}&target=${target}&bookingId=${bookingId}&role=worker`;

  const onMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.event === 'callEnded') {
        setCallEnded(true);
        setTimeout(() => {
          onBack();
        }, 1500);
      }
    } catch (e) {
      console.log('WebView Message Error:', e);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <ChevronLeftIcon color="#ffffff" size={24} />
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
    backgroundColor: COLORS.secondary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.primaryDark,
  },
  backBtn: {
    padding: 8,
    marginRight: 16,
  },
  title: {
    color: COLORS.textOnPrimary,
    fontSize: 18,
    fontWeight: 'bold',
  },
  webview: {
    flex: 1,
    backgroundColor: COLORS.secondary,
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
