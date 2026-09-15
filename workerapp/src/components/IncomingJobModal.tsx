import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Animated, Easing, useWindowDimensions } from 'react-native';
import { Audio } from 'expo-av';
import { COLORS } from '../theme/colors';
import { MapPinIcon, CalendarIcon, WalletIcon, ZapIcon, CompassIcon } from './CustomIcons';
import { useWorkerStore } from '../store/workerStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../constants/translations';

interface IncomingJobModalProps {
  jobData: any;
  onAccept: (jobId: string) => void;
  onDecline: () => void;
}

// Haversine distance in km — same formula used in JobScreens.tsx/
// DashboardScreen.tsx for consistency across the app.
const calculateDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

export const IncomingJobModal: React.FC<IncomingJobModalProps> = ({ jobData, onAccept, onDecline }) => {
  // Was a module-scope Dimensions.get('window') snapshot baked into the
  // card's fixed StyleSheet width — stale on rotation/fold, and on a tablet
  // stretched to a huge 90%-width card. useWindowDimensions() re-renders
  // live and the width is capped so it doesn't blow up on larger screens.
  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = Math.min(screenWidth * 0.9, 420);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const sound = useRef<Audio.Sound | null>(null);
  const { preferences, worker } = useWorkerStore(
    useShallow((state) => ({
      preferences: state.preferences,
      worker: state.worker,
    }))
  );
  const { t } = useTranslation();

  const customerLat = jobData?.lat ?? jobData?.rawBooking?.lat;
  const customerLng = jobData?.lng ?? jobData?.rawBooking?.lng;
  const quantity = jobData?.quantity ?? jobData?.rawBooking?.quantity ?? 1;
  const distanceKm = (worker?.lat != null && worker?.lng != null && customerLat != null && customerLng != null)
    ? calculateDistanceKm(worker.lat, worker.lng, customerLat, customerLng)
    : null;

  useEffect(() => {
    if (!jobData) return;

    // Pulse animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.15,
          duration: 800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Play ringing sound only if alarm is enabled
    const playSound = async () => {
      if (!preferences.alarmSound) return;
      try {
        await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
        const { sound: audioSound } = await Audio.Sound.createAsync(
          require('../../assets/ringtone.mp3'),
          { shouldPlay: true, isLooping: false }
        );
        sound.current = audioSound;
      } catch (error) {
        // Sound failed – silently ignore; don't block the job flow
      }
    };
    playSound();

    return () => {
      (async () => {
        try {
          if (sound.current) {
            await sound.current.stopAsync();
            await sound.current.unloadAsync();
            sound.current = null;
          }
        } catch {
          // Ignore cleanup errors
        }
      })();
    };
  }, [jobData]);

  if (!jobData) return null;

  return (
    <View style={StyleSheet.absoluteFillObject} pointerEvents="auto">
      <View style={styles.container}>
        <View style={styles.overlay} />

        <View style={[styles.content, { width: cardWidth }]}>
          <Animated.View style={[styles.pulseCircle, { transform: [{ scale: pulseAnim }] }]} />
          
          <View style={styles.iconContainer}>
            <ZapIcon color="#fff" size={40} />
          </View>
          
          <Text style={styles.title}>New Job Request</Text>
          <Text style={styles.subtitle}>A customer nearby requested your service</Text>
          
          <View style={styles.card}>
            <Text style={styles.serviceName}>
              {jobData.serviceName || 'Requested Service'}{jobData.subServicePreference ? ` - ${jobData.subServicePreference}` : ''}{quantity > 1 ? ` × ${quantity}` : ''}
            </Text>
            
            <View style={styles.detailRow}>
              <MapPinIcon color={COLORS.primary} size={20} />
              <Text style={styles.detailText} numberOfLines={2}>{jobData.address || 'Address not provided'}</Text>
            </View>

            {distanceKm !== null && (
              <View style={styles.detailRow}>
                <CompassIcon color={COLORS.primary} size={20} />
                <Text style={styles.detailText}>{distanceKm.toFixed(1)} {t('incoming_job_distance_away')}</Text>
              </View>
            )}

            <View style={styles.detailRow}>
              <CalendarIcon color={COLORS.primary} size={20} />
              <Text style={styles.detailText}>{jobData.date || 'Today'} at {jobData.time || 'ASAP'}</Text>
            </View>

            <View style={styles.detailRow}>
              <WalletIcon color={COLORS.primary} size={20} />
              <Text style={styles.detailText}>Est. Amount: ₹{jobData.totalAmount != null ? Number(jobData.totalAmount).toFixed(2) : '...'}</Text>
            </View>
          </View>

          <View style={styles.actionContainer}>
            <TouchableOpacity style={styles.declineBtn} onPress={onDecline}>
              <Text style={styles.declineText}>DECLINE</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.acceptBtn} onPress={() => onAccept(jobData.bookingId)}>
              <Text style={styles.acceptText}>ACCEPT JOB</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 99999,
    elevation: 99999,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.85)',
  },
  content: {
    backgroundColor: '#1E293B',
    borderRadius: 24,
    padding: 30,
    alignItems: 'center',
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  pulseCircle: {
    position: 'absolute',
    top: -20,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    zIndex: 1,
  },
  iconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    zIndex: 2,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 15,
    elevation: 10,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: COLORS.textOnPrimary,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#ccc',
    marginBottom: 30,
    textAlign: 'center',
  },
  card: {
    backgroundColor: COLORS.surface,
    width: '100%',
    borderRadius: 20,
    padding: 24,
    marginBottom: 30,
  },
  serviceName: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 20,
    textAlign: 'center',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  detailText: {
    fontSize: 16,
    color: COLORS.textSecondary,
    marginLeft: 12,
    flex: 1,
    fontWeight: '500',
  },
  amountText: {
    fontSize: 20,
    color: COLORS.primaryDark,
    fontWeight: '800',
    marginLeft: 12,
  },
  actionContainer: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
  },
  declineBtn: {
    flex: 1,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 2,
    borderColor: COLORS.danger,
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: 'center',
    marginRight: 10,
  },
  declineText: {
    color: COLORS.danger,
    fontSize: 18,
    fontWeight: '700',
  },
  acceptBtn: {
    flex: 2,
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: 'center',
    marginLeft: 10,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  acceptText: {
    color: COLORS.textOnPrimary,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 1,
  },
});
