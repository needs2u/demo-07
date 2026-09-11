import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Platform
} from 'react-native';
import { COLORS } from '../theme/colors';
import { useWorkerStore } from '../store/workerStore';
import { useShallow } from 'zustand/react/shallow';
import { api } from '../lib/api';

interface DeleteAccountModalProps {
  visible: boolean;
  onClose: () => void;
}

const DELETION_REASONS = [
  'No longer taking jobs on the platform',
  'Created a duplicate/temporary account',
  'Concerned about privacy & data',
  'Too many notifications',
  'Switching to another platform',
  'Other reason'
];

// Deletion is never immediate — it just files a request that an admin has
// to approve. The worker backend has no JWT auth, so this identifies the
// account with worker.id in the request body, same as every other worker
// route. See backend/src/routes/accountDeletion.ts.
export const DeleteAccountModal: React.FC<DeleteAccountModalProps> = ({
  visible,
  onClose,
}) => {
  const { worker } = useWorkerStore(
    useShallow((state) => ({
      worker: state.worker,
    }))
  );
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [otherReasonText, setOtherReasonText] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [step, setStep] = useState<'reason' | 'confirm'>('reason');

  const handleReset = () => {
    setSelectedReason('');
    setOtherReasonText('');
    setStep('reason');
    setIsSubmitting(false);
    onClose();
  };

  const handleSubmitRequest = async () => {
    const workerId = worker?._id;
    if (!workerId) {
      const message = 'Could not find your worker account. Please try again after refreshing your profile.';
      if (Platform.OS === 'web') alert(message); else Alert.alert('Error', message);
      return;
    }

    try {
      setIsSubmitting(true);
      const finalReason = selectedReason === 'Other reason' ? (otherReasonText || 'Other reason') : selectedReason;

      await api.post('/api/account-deletion/worker-request', { workerId, reason: finalReason });

      handleReset();

      const message = 'Your request has been submitted for review. Your account stays active and usable until an admin approves it — we\'ll process it shortly.';
      if (Platform.OS === 'web') {
        alert(message);
      } else {
        Alert.alert('Request Submitted', message);
      }
    } catch (err: any) {
      console.error('Delete account request error:', err);
      const message = err?.response?.data?.message || 'Could not submit your request right now. Please try again.';
      if (Platform.OS === 'web') {
        alert(message);
      } else {
        Alert.alert('Request Failed', message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleReset}
    >
      <View style={styles.backdrop}>
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.iconCircle}>
              <Text style={{ fontSize: 20 }}>⚠️</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.title}>Delete Account</Text>
              <Text style={styles.subtitle}>Requires admin approval</Text>
            </View>
            <TouchableOpacity onPress={handleReset} style={styles.closeBtn} activeOpacity={0.7}>
              <Text style={{ fontSize: 16, color: COLORS.textSecondary }}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
            {step === 'reason' ? (
              <View>
                <View style={styles.warningBox}>
                  <Text style={styles.warningText}>Once an admin approves this request:</Text>
                  <Text style={styles.bulletItem}>• You'll lose access to your account immediately</Text>
                  <Text style={styles.bulletItem}>• Your profile, jobs and earnings stay on file for 30 days</Text>
                  <Text style={styles.bulletItem}>• After 30 days, everything is permanently erased</Text>
                </View>

                <Text style={styles.sectionHeading}>Please select a reason for deletion:</Text>

                {DELETION_REASONS.map((reason) => {
                  const isSelected = selectedReason === reason;
                  return (
                    <TouchableOpacity
                      key={reason}
                      style={[styles.reasonOption, isSelected && styles.reasonOptionSelected]}
                      onPress={() => setSelectedReason(reason)}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.radioCircle, isSelected && styles.radioCircleActive]}>
                        {isSelected && <View style={styles.radioDot} />}
                      </View>
                      <Text style={[styles.reasonText, isSelected && styles.reasonTextSelected]}>
                        {reason}
                      </Text>
                    </TouchableOpacity>
                  );
                })}

                {selectedReason === 'Other reason' && (
                  <TextInput
                    style={styles.textInput}
                    placeholder="Tell us more (optional)..."
                    placeholderTextColor={COLORS.textMuted}
                    value={otherReasonText}
                    onChangeText={setOtherReasonText}
                    multiline
                    numberOfLines={3}
                  />
                )}
              </View>
            ) : (
              <View>
                <View style={[styles.warningBox, { backgroundColor: COLORS.dangerLight, borderColor: '#f3b0ab' }]}>
                  <Text style={[styles.warningText, { color: '#8a2620', fontWeight: '800' }]}>
                    Confirm Your Request
                  </Text>
                  <Text style={{ fontSize: 13, color: '#a03229', marginTop: 4, lineHeight: 18 }}>
                    An admin will review this request. You can keep working normally until then — nothing is deleted yet.
                  </Text>
                </View>

                <Text style={[styles.sectionHeading, { marginTop: 16 }]}>
                  Reason: <Text style={{ fontWeight: '800', color: COLORS.textPrimary }}>{selectedReason === 'Other reason' ? (otherReasonText || 'Other reason') : selectedReason}</Text>
                </Text>
              </View>
            )}
          </ScrollView>

          {/* Footer Buttons */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={step === 'confirm' ? () => setStep('reason') : handleReset}
              disabled={isSubmitting}
              activeOpacity={0.8}
            >
              <Text style={styles.cancelBtnText}>{step === 'confirm' ? 'Back' : 'Keep Account'}</Text>
            </TouchableOpacity>

            {step === 'reason' ? (
              <TouchableOpacity
                style={[styles.continueBtn, !selectedReason && styles.disabledBtn]}
                onPress={() => setStep('confirm')}
                disabled={!selectedReason}
                activeOpacity={0.8}
              >
                <Text style={styles.continueBtnText}>Continue</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={handleSubmitRequest}
                disabled={isSubmitting}
                activeOpacity={0.8}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.deleteBtnText}>Submit Request</Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.dangerLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 20,
    backgroundColor: COLORS.background,
  },
  warningBox: {
    backgroundColor: COLORS.warningLight,
    borderColor: '#f5c896',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  warningText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#8a5316',
    marginBottom: 6,
  },
  bulletItem: {
    fontSize: 12,
    color: '#8a5316',
    lineHeight: 18,
  },
  sectionHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 10,
  },
  reasonOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
    backgroundColor: COLORS.surface,
  },
  reasonOptionSelected: {
    borderColor: COLORS.danger,
    backgroundColor: COLORS.dangerLight,
  },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  radioCircleActive: {
    borderColor: COLORS.danger,
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.danger,
  },
  reasonText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  reasonTextSelected: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  textInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    fontSize: 13,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.background,
    marginTop: 6,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  continueBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
  deleteBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
  disabledBtn: {
    opacity: 0.45,
  },
});

export default DeleteAccountModal;
