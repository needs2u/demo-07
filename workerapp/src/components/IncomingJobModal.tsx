import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, Easing, useWindowDimensions } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { COLORS } from '../theme/colors';
import { MapPinIcon, CalendarIcon, WalletIcon, ZapIcon, CompassIcon } from './CustomIcons';
import { useWorkerStore } from '../store/workerStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../constants/translations';
import { calculateDistance as calculateDistanceKm } from '../lib/distance';
import { useRoadDistanceKm } from '../lib/roadDistance';
import { getNetWorkerPayout } from '../lib/api';

interface IncomingJobModalProps {
  jobData: any;
  onAccept: (jobId: string) => void;
  onDecline: () => void;
}

export const IncomingJobModal: React.FC<IncomingJobModalProps> = ({ jobData, onAccept, onDecline }) => {
  // Was a module-scope Dimensions.get('window') snapshot baked into the
  // card's fixed StyleSheet width — stale on rotation/fold, and on a tablet
  // stretched to a huge 90%-width card. useWindowDimensions() re-renders
  // live and the width is capped so it doesn't blow up on larger screens.
  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = Math.min(screenWidth * 0.9, 420);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const sound = useRef<AudioPlayer | null>(null);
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
  const directKm = (worker?.lat != null && worker?.lng != null && customerLat != null && customerLng != null)
    ? calculateDistanceKm(worker.lat, worker.lng, customerLat, customerLng)
    : null;
  // The distance by road, which is what the partner will actually travel.
  // The direct distance is shown for the moment it takes to arrive, and
  // kept if there is no road distance to be had.
  const roadKm = useRoadDistanceKm(
    jobData && worker?.lat != null && worker?.lng != null ? { lat: worker.lat, lng: worker.lng } : null,
    jobData && customerLat != null && customerLng != null ? { lat: Number(customerLat), lng: Number(customerLng) } : null,
  );
  const distanceKm = roadKm ?? directKm;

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
        await setAudioModeAsync({ playsInSilentMode: true });
        const player = createAudioPlayer(require('../../assets/ringtone.mp3'));
        sound.current = player;
        player.play();
      } catch (error) {
        // Sound failed – silently ignore; don't block the job flow
      }
    };
    playSound();

    return () => {
      try {
        if (sound.current) {
          sound.current.pause();
          sound.current.remove();
          sound.current = null;
        }
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [jobData]);

  if (!jobData) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="auto">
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
                <Text style={styles.detailText}>{distanceKm.toFixed(1)} {t('incoming_job_distance_away')}{roadKm !== null ? ' by road' : ''}</Text>
              </View>
            )}

            <View style={styles.detailRow}>
              <CalendarIcon color={COLORS.primary} size={20} />
              <Text style={styles.detailText}>{jobData.date || 'Today'} at {jobData.time || 'ASAP'}</Text>
            </View>

            <View style={styles.detailRow}>
              <WalletIcon color={COLORS.primary} size={20} />
              <Text style={styles.detailText}>
                Job Price: ₹{jobData.totalAmount != null ? Number(jobData.totalAmount).toFixed(2) : '...'}
                {jobData.totalAmount != null ? (
                  <Text style={{ color: COLORS.success, fontWeight: '800' }}>
                    {'  ·  '}You earn ₹{getNetWorkerPayout(jobData.rawBooking || jobData).toFixed(2)}
                  </Text>
                ) : null}
              </Text>
            </View>
          </View>

          <View style={styles.actionContainer}>
            <TouchableOpacity style={styles.declineBtn} onPress={onDecline}>
              <Text style={styles.declineText}>Decline</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.acceptBtn} onPress={() => onAccept(jobData.bookingId)}>
              <Text style={styles.acceptText}>Accept Job</Text>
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
    ...StyleSheet.absoluteFill,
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
