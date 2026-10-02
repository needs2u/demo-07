import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  RefreshControl,
  Alert
} from 'react-native';
// expo-image instead of RN's plain Image — real disk/memory caching, which
// matters here since this screen shows up to 6 KYC document photos
// (Aadhaar front/back, PAN front/back, license front/back) at once.
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as Linking from 'expo-linking';
import { downscaleImage } from '../lib/imageUtils';
import { COLORS } from '../theme/colors';
import { Card, Input, Button, Badge } from '../components/UI';
import {
  CheckCircleIcon,
  ShieldIcon,
  UploadCloudIcon,
  FileTextIcon
} from '../components/CustomIcons';
import { useWorkerStore } from '../store/workerStore';
import { useShallow } from 'zustand/react/shallow';
import { getWorkerKyc, updateWorkerKyc, uploadImage, resolveImageUrl } from '../lib/api';
import { useResponsive } from '../lib/useResponsive';

interface KycScreenProps {
  onBack: () => void;
}

type KycDocType = 'aadhaar' | 'aadhaarBack' | 'pan' | 'drivingLicense' | 'drivingLicenseBack';

const KYC_DOC_LABELS: Record<KycDocType, string> = {
  aadhaar: 'Aadhaar Front',
  aadhaarBack: 'Aadhaar Back',
  pan: 'PAN Card',
  drivingLicense: 'Driving License Front',
  drivingLicenseBack: 'Driving License Back',
};

export const KycScreen: React.FC<KycScreenProps> = ({ onBack }) => {
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const { worker, refreshWorker } = useWorkerStore(
    useShallow((state) => ({
      worker: state.worker,
      refreshWorker: state.refreshWorker,
    }))
  );
  const [aadhaar, setAadhaar] = useState('');
  const [pan, setPan] = useState('');
  const [aadhaarImage, setAadhaarImage] = useState<string | null>(null);
  // Was completely missing — the upload box claimed to accept "Aadhaar
  // front & back" but there was only ever one image slot, so a re-uploaded
  // "back" photo just silently overwrote the front. The backend's
  // WorkerKYC.aadhaarBackImage field already existed and was already
  // accepted by the /kyc route — nothing here ever sent it.
  const [aadhaarBackImage, setAadhaarBackImage] = useState<string | null>(null);
  const [panImage, setPanImage] = useState<string | null>(null);
  // Every document worker submits should have both sides captured, same as
  // Aadhaar — driving license's back carries real info too (vehicle class
  // endorsements) and was previously never asked for.
  // Also missing entirely — onboarding's own document step already
  // collects this (see App.tsx's drivingLicenseUrl), but once onboarding
  // was done there was no way to view, re-upload, or fix a rejected one.
  const [drivingLicenseImage, setDrivingLicenseImage] = useState<string | null>(null);
  const [drivingLicenseBackImage, setDrivingLicenseBackImage] = useState<string | null>(null);
  // A previously-uploaded document can 404 (e.g. backend storage was reset)
  // even though we still have its URL saved — without this, Image just
  // renders a blank/white box with no indication anything's wrong.
  const [aadhaarImageFailed, setAadhaarImageFailed] = useState(false);
  const [aadhaarBackImageFailed, setAadhaarBackImageFailed] = useState(false);
  const [panImageFailed, setPanImageFailed] = useState(false);
  const [drivingLicenseImageFailed, setDrivingLicenseImageFailed] = useState(false);
  const [drivingLicenseBackImageFailed, setDrivingLicenseBackImageFailed] = useState(false);
  const [status, setStatus] = useState('Not Submitted');
  // Backend now stores why a rejection happened (was only ever emailed
  // before) — nothing here showed it, so a rejected worker had no idea
  // what to fix without digging up that email.
  const [rejectionReason, setRejectionReason] = useState('');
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
            setAadhaarBackImage(data.aadhaarBackImage || null);
            setPanImage(data.panImage || null);
            setDrivingLicenseImage(data.drivingLicense || null);
            setDrivingLicenseBackImage(data.drivingLicenseBackImage || null);
            setAadhaarImageFailed(false);
            setAadhaarBackImageFailed(false);
            setPanImageFailed(false);
            setDrivingLicenseImageFailed(false);
            setDrivingLicenseBackImageFailed(false);
            setStatus(data.status);
            setRejectionReason(data.rejectionReason || '');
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
          setAadhaarBackImage(data.aadhaarBackImage || null);
          setPanImage(data.panImage || null);
          setDrivingLicenseImage(data.drivingLicense || null);
          setDrivingLicenseBackImage(data.drivingLicenseBackImage || null);
          setAadhaarImageFailed(false);
          setAadhaarBackImageFailed(false);
          setPanImageFailed(false);
          setDrivingLicenseImageFailed(false);
          setDrivingLicenseBackImageFailed(false);
          setStatus(data.status);
          setRejectionReason(data.rejectionReason || '');
        } else {
          setStatus('Not Submitted');
        }
      } catch (err) {
        console.log('Error refreshing KYC:', err);
      }
    }
    setRefreshing(false);
  }, [refreshWorker, worker?._id]);

  const setImageForType = (type: KycDocType, uri: string) => {
    if (type === 'aadhaar') {
      setAadhaarImage(uri);
      setAadhaarImageFailed(false);
    } else if (type === 'aadhaarBack') {
      setAadhaarBackImage(uri);
      setAadhaarBackImageFailed(false);
    } else if (type === 'pan') {
      setPanImage(uri);
      setPanImageFailed(false);
    } else if (type === 'drivingLicense') {
      setDrivingLicenseImage(uri);
      setDrivingLicenseImageFailed(false);
    } else {
      setDrivingLicenseBackImage(uri);
      setDrivingLicenseBackImageFailed(false);
    }
  };

  // Rear camera + a card-shaped aspect ratio — this is a document scan, not
  // a selfie, so the front-camera/square-aspect pattern used elsewhere in
  // this app (onboarding profile photo) doesn't fit here.
  const captureDocumentPhoto = async (type: KycDocType) => {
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
        // quality: 1 — anything less makes expo-image-picker itself decode
        // the full-resolution photo unsampled just to compress it (see
        // imageUtils.ts), which crashed the app on lower-RAM devices right
        // after scanning a document. downscaleImage() below does the resize
        // instead, exactly once, at a safe target size.
        quality: 1,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setImageForType(type, await downscaleImage(result.assets[0].uri));
      }
    } catch (error) {
      console.log('Error scanning document:', error);
      alert('Could not open the camera to scan this document.');
    }
  };

  const pickFromGallery = async (type: KycDocType) => {
    try {
      // No permission needed: this opens the system photo picker (Android
      // Photo Picker / iOS PHPicker). READ_MEDIA_* are blocked in app.json.
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 1,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setImageForType(type, await downscaleImage(result.assets[0].uri));
      }
    } catch (error) {
      console.log('Error picking image:', error);
      alert('Could not open the photo library.');
    }
  };

  // The upload boxes already advertised "JPG/PNG/PDF" as accepted, but
  // nothing here could actually pick a PDF (only camera/gallery) — a worker
  // could never fulfil what the hint text promised. Also, a document that
  // WAS uploaded as a PDF elsewhere (onboarding's own upload step, which now
  // offers PDF too) would land here as a url ending in .pdf, and the
  // <Image> preview below would just fail to decode it and show "Couldn't
  // load this document" — technically uploaded fine, but looked broken.
  const pickPdfDocument = async (type: KycDocType) => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setImageForType(type, result.assets[0].uri);
      }
    } catch (error) {
      console.log('Error picking PDF:', error);
      alert('Error selecting PDF file');
    }
  };

  const handlePickImage = (type: KycDocType) => {
    if (status === 'Verified') return;

    if (Platform.OS === 'web') {
      if (typeof document !== 'undefined') {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*,.pdf,application/pdf';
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
    // Android's native alert only reliably renders 3 buttons — "choose an
    // existing file" is a second-level alert instead of a 4th button here,
    // same fix as OnboardingScreen.tsx's document upload step.
    Alert.alert(
      `${KYC_DOC_LABELS[type]} Document`,
      'Scan with camera or choose an existing file',
      [
        { text: 'Scan with Camera', onPress: () => captureDocumentPhoto(type) },
        {
          text: 'Choose Existing File', onPress: () => Alert.alert(
            'Choose File Type',
            'Select a photo or attach a PDF',
            [
              { text: 'Photo from Gallery', onPress: () => pickFromGallery(type) },
              { text: 'PDF Document', onPress: () => pickPdfDocument(type) },
              { text: 'Cancel', style: 'cancel' },
            ],
            { cancelable: true }
          )
        },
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
    if (pan.trim() && pan.trim().length !== 10) {
      alert('Please enter a valid 10-character PAN Card Number or leave it empty');
      return;
    }

    setLoading(true);
    try {
      let uploadedAadhaar = aadhaarImage;
      let uploadedAadhaarBack = aadhaarBackImage;
      let uploadedPan = panImage;
      let uploadedLicense = drivingLicenseImage;
      let uploadedLicenseBack = drivingLicenseBackImage;

      // Was `data:image` only — a PDF picked on web comes back as a
      // `data:application/pdf;...` uri, which that check missed, so a
      // web-picked PDF was treated as "already uploaded" and its raw base64
      // data was sent straight to the backend as if it were a final URL.
      const isLocalUri = (uri: string) => uri.startsWith('file://') || uri.startsWith('data:');

      if (aadhaarImage && isLocalUri(aadhaarImage)) {
        uploadedAadhaar = await uploadImage(aadhaarImage);
      }
      if (aadhaarBackImage && isLocalUri(aadhaarBackImage)) {
        uploadedAadhaarBack = await uploadImage(aadhaarBackImage);
      }
      if (panImage && isLocalUri(panImage)) {
        uploadedPan = await uploadImage(panImage);
      }
      if (drivingLicenseImage && isLocalUri(drivingLicenseImage)) {
        uploadedLicense = await uploadImage(drivingLicenseImage);
      }
      if (drivingLicenseBackImage && isLocalUri(drivingLicenseBackImage)) {
        uploadedLicenseBack = await uploadImage(drivingLicenseBackImage);
      }

      await updateWorkerKyc(worker._id, {
        aadhaarNumber: aadhaar.trim(),
        panNumber: pan.trim() ? pan.trim().toUpperCase() : '',
        aadhaarImage: uploadedAadhaar,
        aadhaarBackImage: uploadedAadhaarBack,
        panImage: uploadedPan,
        drivingLicense: uploadedLicense,
        drivingLicenseBackImage: uploadedLicenseBack
      });
      // Without this, a second save (without touching the image again)
      // would still see a local file:// URI in state and needlessly
      // re-upload the same file — sync local state to what's now saved.
      setAadhaarImage(uploadedAadhaar);
      setAadhaarBackImage(uploadedAadhaarBack);
      setPanImage(uploadedPan);
      setDrivingLicenseImage(uploadedLicense);
      setDrivingLicenseBackImage(uploadedLicenseBack);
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

  // A PDF url rendered through expo-image's <Image> fires onError (it's not
  // a decodable image), which fell into the "Couldn't load this document"
  // branch below — a document that uploaded fine looked like a broken/failed
  // upload. Checked by extension instead of tracking a separate flag, since
  // these are plain saved url/local-uri strings with no other metadata.
  const isPdfUri = (uri: string) => /\.pdf(\?|$)/i.test(uri) || uri.startsWith('data:application/pdf');

  // Shared by all 4 document slots (Aadhaar front, Aadhaar back, PAN,
  // driving license) — was duplicated per-document before, which is how
  // the Aadhaar "back" slot ended up missing in the first place (the
  // front box's copy just said "front & back" while only ever wiring up
  // one image).
  const renderDocBox = (
    type: KycDocType,
    image: string | null,
    imageFailed: boolean,
    setImageFailed: (failed: boolean) => void,
    uploadHint: string
  ) => (
    <TouchableOpacity
      style={styles.uploadBox}
      onPress={() => handlePickImage(type)}
      disabled={isVerified}
    >
      {image && isPdfUri(image) ? (
        <View style={{ width: '100%', alignItems: 'center', paddingVertical: 20 }}>
          <FileTextIcon color={COLORS.primary} size={36} />
          <Text style={[styles.uploadText, { marginTop: 8 }]}>PDF Document Uploaded</Text>
          <TouchableOpacity onPress={() => Linking.openURL(resolveImageUrl(image))} style={{ marginTop: 4 }}>
            <Text style={{ color: COLORS.primary, fontSize: 12, fontWeight: '700', textDecorationLine: 'underline' }}>View PDF</Text>
          </TouchableOpacity>
          {!isVerified && (
            <View style={[styles.replaceBadge, { position: 'relative', bottom: undefined, marginTop: 10 }]}>
              <Text style={styles.replaceBadgeText}>Tap to Replace</Text>
            </View>
          )}
        </View>
      ) : image && !imageFailed ? (
        <View style={{ width: '100%' }}>
          <Image
            source={{ uri: resolveImageUrl(image) }}
            style={{ width: '100%', height: 180, borderRadius: 8 }}
            contentFit="contain"
            onError={() => setImageFailed(true)}
          />
          {!isVerified && (
            <View style={styles.replaceBadge}>
              <Text style={styles.replaceBadgeText}>Tap to Replace</Text>
            </View>
          )}
        </View>
      ) : image && imageFailed ? (
        <>
          <UploadCloudIcon color={COLORS.danger} size={30} />
          <Text style={[styles.uploadText, { color: COLORS.danger }]}>Couldn't load this document</Text>
          <Text style={styles.uploadSub}>Tap to scan or upload it again</Text>
        </>
      ) : (
        <>
          <UploadCloudIcon color={COLORS.primary} size={30} />
          <Text style={styles.uploadText}>{uploadHint}</Text>
          <Text style={styles.uploadSub}>Max size: 5MB (JPG/PNG/PDF)</Text>
        </>
      )}
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Custom Header */}
      <View style={[styles.header, centerOnTablet]}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Text style={{ fontSize: 24, color: COLORS.textPrimary }}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>KYC Verification</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={[styles.scroll, centerOnTablet]}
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

        {status === 'Rejected' && rejectionReason ? (
          <View style={{ backgroundColor: '#FEF2F2', padding: 12, borderRadius: 10, marginBottom: 16, borderWidth: 1, borderColor: '#FECACA' }}>
            <Text style={{ color: '#991B1B', fontSize: 12, fontWeight: '700', marginBottom: 2 }}>Rejection reason</Text>
            <Text style={{ color: '#991B1B', fontSize: 12, fontWeight: '600' }}>{rejectionReason}</Text>
          </View>
        ) : null}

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
              <Text style={styles.docSubLabel}>Front Side</Text>
              {renderDocBox('aadhaar', aadhaarImage, aadhaarImageFailed, setAadhaarImageFailed, 'Tap to upload Aadhaar front')}
              <Text style={[styles.docSubLabel, { marginTop: 14 }]}>Back Side</Text>
              {renderDocBox('aadhaarBack', aadhaarBackImage, aadhaarBackImageFailed, setAadhaarBackImageFailed, 'Tap to upload Aadhaar back')}
            </Card>

            <Text style={styles.sectionHeading}>PAN Details (Optional)</Text>
            <Card style={styles.formCard}>
              <Input
                label="PAN Card Number (Optional)"
                placeholder="ABCDE1234F"
                value={pan}
                onChangeText={setPan}
                maxLength={10}
                editable={!isVerified}
              />
              {renderDocBox('pan', panImage, panImageFailed, setPanImageFailed, 'Tap to upload PAN card (Optional)')}
            </Card>

            <Text style={styles.sectionHeading}>Driving License (Optional)</Text>
            <Card style={styles.formCard}>
              <Text style={styles.docSubLabel}>Front Side</Text>
              {renderDocBox('drivingLicense', drivingLicenseImage, drivingLicenseImageFailed, setDrivingLicenseImageFailed, 'Tap to upload license front')}
              <Text style={[styles.docSubLabel, { marginTop: 14 }]}>Back Side</Text>
              {renderDocBox('drivingLicenseBack', drivingLicenseBackImage, drivingLicenseBackImageFailed, setDrivingLicenseBackImageFailed, 'Tap to upload license back')}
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
    backgroundColor: '#FFFFFF',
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
  docSubLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 4,
    marginTop: 10,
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
