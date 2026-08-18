import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Platform,
  RefreshControl,
  Alert
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { COLORS } from '../theme/colors';
import { Card, Input, Button, Badge } from '../components/UI';
import { 
  CheckCircleIcon,
  ShieldIcon,
  UploadCloudIcon
} from '../components/CustomIcons';
import { useWorkerStore } from '../store/workerStore';
import { getWorkerKyc, updateWorkerKyc, uploadImage, resolveImageUrl } from '../lib/api';

interface KycScreenProps {
  onBack: () => void;
}

export const KycScreen: React.FC<KycScreenProps> = ({ onBack }) => {
  const { worker, refreshWorker } = useWorkerStore();
  const [aadhaar, setAadhaar] = useState('');
  const [pan, setPan] = useState('');
  const [aadhaarImage, setAadhaarImage] = useState<string | null>(null);
  const [panImage, setPanImage] = useState<string | null>(null);
  // A previously-uploaded document can 404 (e.g. backend storage was reset)
  // even though we still have its URL saved — without this, Image just
  // renders a blank/white box with no indication anything's wrong.
  const [aadhaarImageFailed, setAadhaarImageFailed] = useState(false);
  const [panImageFailed, setPanImageFailed] = useState(false);
  const [status, setStatus] = useState('Not Submitted');
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (worker?._id) {
      getWorkerKyc(worker._id)
        .then(data => {
          if (data && data.status) {
            setAadhaar(data.aadhaarNumber || '');
            setPan(data.panNumber || '');
            setAadhaarImage(data.aadhaarImage || null);
            setPanImage(data.panImage || null);
            setAadhaarImageFailed(false);
            setPanImageFailed(false);
            setStatus(data.status);
          } else {
            setStatus('Not Submitted');
          }
        })
        .catch(err => console.log('Error fetching KYC:', err))
        .finally(() => setFetching(false));
    }
  }, [worker?._id]);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshWorker();
    if (worker?._id) {
      try {
        const data = await getWorkerKyc(worker._id);
        if (data && data.status) {
          setAadhaar(data.aadhaarNumber || '');
          setPan(data.panNumber || '');
          setAadhaarImage(data.aadhaarImage || null);
          setPanImage(data.panImage || null);
          setAadhaarImageFailed(false);
          setPanImageFailed(false);
          setStatus(data.status);
        } else {
          setStatus('Not Submitted');
        }
      } catch (err) {
        console.log('Error refreshing KYC:', err);
      }
    }
    setRefreshing(false);
  }, [refreshWorker, worker?._id]);

  const setImageForType = (type: 'aadhaar' | 'pan', uri: string) => {
    if (type === 'aadhaar') {
      setAadhaarImage(uri);
      setAadhaarImageFailed(false);
    } else {
      setPanImage(uri);
      setPanImageFailed(false);
    }
  };

  // Rear camera + a card-shaped aspect ratio — this is a document scan, not
  // a selfie, so the front-camera/square-aspect pattern used elsewhere in
  // this app (onboarding profile photo) doesn't fit here.
  const captureDocumentPhoto = async (type: 'aadhaar' | 'pan') => {
    try {
      const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
      if (!permissionResult.granted) {
        alert('Camera access is required to scan your document.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        cameraType: ImagePicker.CameraType.back,
        allowsEditing: true,
        aspect: [16, 10],
        quality: 0.8,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setImageForType(type, result.assets[0].uri);
      }
    } catch (error) {
      console.log('Error scanning document:', error);
      alert('Could not open the camera to scan this document.');
    }
  };

  const pickFromGallery = async (type: 'aadhaar' | 'pan') => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        alert('Permission to access media library is required to upload images!');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setImageForType(type, result.assets[0].uri);
      }
    } catch (error) {
      console.log('Error picking image:', error);
      alert('Could not open the photo library.');
    }
  };

  const handlePickImage = (type: 'aadhaar' | 'pan') => {
    if (status === 'Verified') return;

    if (Platform.OS === 'web') {
      if (typeof document !== 'undefined') {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = (e: any) => {
          const file = e.target.files?.[0];
          if (file) {
            const reader = new FileReader();
            reader.onload = async (event) => {
              if (event.target?.result) {
                setImageForType(type, event.target.result as string);
              }
            };
            reader.readAsDataURL(file);
          }
        };
        input.click();
      }
      return;
    }

    // "KYC scan" implies a camera-capture option, not only picking an
    // existing gallery photo — offer both, matching the take-photo/
    // choose-from-gallery pattern already used elsewhere in this app.
    Alert.alert(
      `${type === 'aadhaar' ? 'Aadhaar' : 'PAN'} Document`,
      'Scan with camera or choose an existing photo',
      [
        { text: 'Scan with Camera', onPress: () => captureDocumentPhoto(type) },
        { text: 'Choose from Gallery', onPress: () => pickFromGallery(type) },
        { text: 'Cancel', style: 'cancel' },
      ],
      { cancelable: true }
    );
  };

  const handleSave = async () => {
    if (!worker?._id) return;
    if (!aadhaar.trim() || aadhaar.trim().length !== 12) {
      alert('Please enter a valid 12-digit Aadhaar Number');
      return;
    }
    if (!pan.trim() || pan.trim().length !== 10) {
      alert('Please enter a valid 10-character PAN Card Number');
      return;
    }

    setLoading(true);
    try {
      let uploadedAadhaar = aadhaarImage;
      let uploadedPan = panImage;

      if (aadhaarImage && (aadhaarImage.startsWith('file://') || aadhaarImage.startsWith('data:image'))) {
        uploadedAadhaar = await uploadImage(aadhaarImage);
      }
      if (panImage && (panImage.startsWith('file://') || panImage.startsWith('data:image'))) {
        uploadedPan = await uploadImage(panImage);
      }

      await updateWorkerKyc(worker._id, {
        aadhaarNumber: aadhaar.trim(),
        panNumber: pan.trim().toUpperCase(),
        aadhaarImage: uploadedAadhaar,
        panImage: uploadedPan
      });
      // Without this, a second save (without touching the image again)
      // would still see a local file:// URI in state and needlessly
      // re-upload the same file — sync local state to what's now saved.
      setAadhaarImage(uploadedAadhaar);
      setPanImage(uploadedPan);
      setStatus('Pending'); // After update, status resets to pending for review
      alert('KYC Details submitted successfully!');
    } catch (err) {
      console.log('Failed to update KYC:', err);
      alert('Failed to update KYC');
    } finally {
      setLoading(false);
    }
  };

  const isVerified = status === 'Verified';

  return (
    <View style={styles.container}>
      {/* Custom Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Text style={{ fontSize: 24, color: COLORS.textPrimary }}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>KYC Verification</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView 
        style={styles.scroll} 
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
      >
        
        {/* Status Banner */}
        <Card style={[
          styles.statusBanner, 
          isVerified 
            ? styles.statusVerifiedBg 
            : (status === 'Not Submitted' ? { backgroundColor: '#F8FAFC', borderColor: '#E2E8F0' } : styles.statusPendingBg)
        ]}>
          <View style={styles.statusBannerLeft}>
            {isVerified ? (
              <CheckCircleIcon color={COLORS.success} size={28} />
            ) : (
              <ShieldIcon color={status === 'Not Submitted' ? COLORS.textMuted : COLORS.warning} size={28} />
            )}
            <View style={{ marginLeft: 12 }}>
              <Text style={styles.statusTitle}>
                {isVerified 
                  ? 'Fully Verified Partner' 
                  : (status === 'Rejected' 
                      ? 'Verification Rejected' 
                      : (status === 'Not Submitted' ? 'KYC Not Submitted' : 'Verification Pending'))}
              </Text>
              <Text style={styles.statusDesc}>
                {isVerified 
                  ? 'Your identity is confirmed.' 
                  : (status === 'Rejected' 
                      ? 'Please re-submit your documents.' 
                      : (status === 'Not Submitted' ? 'Please upload your Aadhaar & PAN details.' : 'Documents submitted. Verification in progress.'))}
              </Text>
            </View>
          </View>
          <Badge 
            label={status} 
            type={isVerified ? 'success' : (status === 'Not Submitted' ? 'neutral' : 'warning')} 
          />
        </Card>

        {fetching ? (
          <Text style={{ textAlign: 'center', marginTop: 20 }}>Loading details...</Text>
        ) : (
          <>
            <Text style={styles.sectionHeading}>Aadhaar Details</Text>
            <Card style={styles.formCard}>
              <Input 
                label="Aadhaar Number" 
                placeholder="0000 0000 0000" 
                value={aadhaar} 
                onChangeText={setAadhaar} 
                keyboardType="number-pad" 
                maxLength={12}
                editable={!isVerified}
              />
              <TouchableOpacity 
                style={styles.uploadBox}
                onPress={() => handlePickImage('aadhaar')}
                disabled={isVerified}
              >
                {aadhaarImage && !aadhaarImageFailed ? (
                  <View style={{ width: '100%' }}>
                    <Image
                      source={{ uri: resolveImageUrl(aadhaarImage) }}
                      style={{ width: '100%', height: 180, borderRadius: 8, resizeMode: 'contain' }}
                      onError={() => setAadhaarImageFailed(true)}
                    />
                    {!isVerified && (
                      <View style={styles.replaceBadge}>
                        <Text style={styles.replaceBadgeText}>Tap to Replace</Text>
                      </View>
                    )}
                  </View>
                ) : aadhaarImage && aadhaarImageFailed ? (
                  <>
                    <UploadCloudIcon color={COLORS.danger} size={30} />
                    <Text style={[styles.uploadText, { color: COLORS.danger }]}>Couldn't load this document</Text>
                    <Text style={styles.uploadSub}>Tap to scan or upload it again</Text>
                  </>
                ) : (
                  <>
                    <UploadCloudIcon color={COLORS.primary} size={30} />
                    <Text style={styles.uploadText}>Tap to upload Aadhaar front & back</Text>
                    <Text style={styles.uploadSub}>Max size: 5MB (JPG/PNG/PDF)</Text>
                  </>
                )}
              </TouchableOpacity>
            </Card>

            <Text style={styles.sectionHeading}>PAN Details</Text>
            <Card style={styles.formCard}>
              <Input 
                label="PAN Card Number" 
                placeholder="ABCDE1234F" 
                value={pan} 
                onChangeText={setPan} 
                maxLength={10}
                editable={!isVerified}
              />
              <TouchableOpacity 
                style={styles.uploadBox}
                onPress={() => handlePickImage('pan')}
                disabled={isVerified}
              >
                {panImage && !panImageFailed ? (
                  <View style={{ width: '100%' }}>
                    <Image
                      source={{ uri: resolveImageUrl(panImage) }}
                      style={{ width: '100%', height: 180, borderRadius: 8, resizeMode: 'contain' }}
                      onError={() => setPanImageFailed(true)}
                    />
                    {!isVerified && (
                      <View style={styles.replaceBadge}>
                        <Text style={styles.replaceBadgeText}>Tap to Replace</Text>
                      </View>
                    )}
                  </View>
                ) : panImage && panImageFailed ? (
                  <>
                    <UploadCloudIcon color={COLORS.danger} size={30} />
                    <Text style={[styles.uploadText, { color: COLORS.danger }]}>Couldn't load this document</Text>
                    <Text style={styles.uploadSub}>Tap to scan or upload it again</Text>
                  </>
                ) : (
                  <>
                    <UploadCloudIcon color={COLORS.primary} size={30} />
                    <Text style={styles.uploadText}>Tap to upload PAN Card</Text>
                    <Text style={styles.uploadSub}>Max size: 5MB (JPG/PNG/PDF)</Text>
                  </>
                )}
              </TouchableOpacity>
            </Card>

            {!isVerified && (
              <Button 
                title={loading ? "Submitting..." : "Submit KYC Details"} 
                onPress={handleSave} 
                variant="primary" 
                size="lg" 
                loading={loading}
                style={{ marginTop: 20 }}
              />
            )}

            {isVerified && (
              <Text style={styles.verifiedFooterText}>
                Your details are securely verified. To update them, please contact partner support.
              </Text>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 16,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderColor: COLORS.borderLight,
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  statusBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    marginBottom: 20,
    borderWidth: 1,
  },
  statusVerifiedBg: {
    backgroundColor: '#ECFDF5',
    borderColor: '#2CA01C',
  },
  statusPendingBg: {
    backgroundColor: '#FFFBEB',
    borderColor: '#F59E0B',
  },
  statusBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  statusTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  statusDesc: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 8,
    marginLeft: 4,
  },
  formCard: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 20,
  },
  uploadBox: {
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FAFAFA',
    marginTop: 10,
  },
  uploadText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
    marginTop: 8,
  },
  uploadSub: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  replaceBadge: {
    position: 'absolute',
    bottom: 8,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  replaceBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  verifiedFooterText: {
    textAlign: 'center',
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 20,
    lineHeight: 18,
    paddingHorizontal: 20,
  }
});
