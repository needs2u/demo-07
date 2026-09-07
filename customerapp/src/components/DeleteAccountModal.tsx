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
import { LucideIcon } from './LucideIcon';
import apiClient from '../api/client';

interface DeleteAccountModalProps {
  visible: boolean;
  onClose: () => void;
}

const DELETION_REASONS = [
  'No longer need home services',
  'Created a duplicate/temporary account',
  'Concerned about privacy & data',
  'Too many notifications / SMS',
  'Switching to another platform',
  'Other reason'
];

// Deletion is never immediate — it just files a request that an admin has
// to approve. Approval soft-deletes the account (blocks login right away)
// and the account is then permanently erased after a 30-day grace period.
// See backend/src/routes/accountDeletion.ts.
export const DeleteAccountModal: React.FC<DeleteAccountModalProps> = ({
  visible,
  onClose,
}) => {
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
    try {
      setIsSubmitting(true);
      const finalReason = selectedReason === 'Other reason' ? (otherReasonText || 'Other reason') : selectedReason;

      await apiClient.post('/account-deletion/user-request', { reason: finalReason });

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
              <LucideIcon name="AlertTriangle" size={24} color="#dc2626" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.title}>Delete Account</Text>
              <Text style={styles.subtitle}>Requires admin approval</Text>
            </View>
            <TouchableOpacity onPress={handleReset} style={styles.closeBtn} activeOpacity={0.7}>
              <LucideIcon name="X" size={20} color="#64748b" />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
            {step === 'reason' ? (
              <View>
                <View style={styles.warningBox}>
                  <Text style={styles.warningText}>
                    ⚠️ Once an admin approves this request:
                  </Text>
                  <Text style={styles.bulletItem}>• You'll lose access to your account immediately</Text>
                  <Text style={styles.bulletItem}>• Your profile, bookings and wallet stay on file for 30 days</Text>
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
                    placeholderTextColor="#94a3b8"
                    value={otherReasonText}
                    onChangeText={setOtherReasonText}
                    multiline
                    numberOfLines={3}
                  />
                )}
              </View>
            ) : (
              <View>
                <View style={[styles.warningBox, { backgroundColor: '#fef2f2', borderColor: '#fca5a5' }]}>
                  <Text style={[styles.warningText, { color: '#991b1b', fontWeight: '800' }]}>
                    Confirm Your Request
                  </Text>
                  <Text style={{ fontSize: 13, color: '#b91c1c', marginTop: 4, lineHeight: 18 }}>
                    An admin will review this request. You can keep using the app normally until then — nothing is deleted yet.
                  </Text>
                </View>

                <Text style={[styles.sectionHeading, { marginTop: 16 }]}>
                  Reason: <Text style={{ fontWeight: '800', color: '#0f172a' }}>{selectedReason === 'Other reason' ? (otherReasonText || 'Other reason') : selectedReason}</Text>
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
    zIndex: 99999,
  },
  modalCard: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: '#ffffff',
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
    borderBottomColor: '#f1f5f9',
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#fee2e2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 20,
    backgroundColor: '#f8fafc',
  },
  warningBox: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  warningText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400e',
    marginBottom: 6,
  },
  bulletItem: {
    fontSize: 12,
    color: '#78350f',
    lineHeight: 18,
  },
  sectionHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 10,
  },
  reasonOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 8,
    backgroundColor: '#ffffff',
  },
  reasonOptionSelected: {
    borderColor: '#dc2626',
    backgroundColor: '#fef2f2',
  },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#cbd5e1',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  radioCircleActive: {
    borderColor: '#dc2626',
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#dc2626',
  },
  reasonText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '500',
  },
  reasonTextSelected: {
    color: '#991b1b',
    fontWeight: '700',
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    fontSize: 13,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
    marginTop: 6,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  continueBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#083281',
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
    backgroundColor: '#dc2626',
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
