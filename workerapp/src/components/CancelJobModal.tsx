import React, { useState } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator, StyleSheet } from 'react-native';
import { LucideIcon } from './LucideIcon';
import { COLORS } from '../theme/colors';

interface CancelJobModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  isLoading?: boolean;
}

const CANCEL_REASONS = [
  'Customer unreachable',
  'Customer not at the location',
  'Location too far / unsafe',
  'Vehicle/tool issue on my end',
  'Personal emergency',
  'Price/scope disagreement with customer',
  'Other'
];

export const CancelJobModal: React.FC<CancelJobModalProps> = ({ visible, onClose, onConfirm, isLoading = false }) => {
  const [selectedReason, setSelectedReason] = useState<string | null>(null);
  const [otherReason, setOtherReason] = useState('');

  const handleConfirm = () => {
    if (selectedReason === 'Other') {
      onConfirm(`Other: ${otherReason.trim()}`);
    } else if (selectedReason) {
      onConfirm(selectedReason);
    }
  };

  const isConfirmDisabled = !selectedReason || (selectedReason === 'Other' && otherReason.trim().length === 0) || isLoading;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>Cancel Job</Text>
            <TouchableOpacity onPress={onClose} disabled={isLoading}>
              <LucideIcon name="X" size={22} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          <Text style={styles.subtitle}>
            Please select a reason for cancelling this job. The customer will be notified.
          </Text>

          <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
            {CANCEL_REASONS.map((reason) => {
              const isSelected = selectedReason === reason;
              return (
                <TouchableOpacity
                  key={reason}
                  style={[styles.reasonRow, isSelected && styles.reasonRowActive]}
                  onPress={() => setSelectedReason(reason)}
                  disabled={isLoading}
                >
                  <View style={[styles.radioOuter, isSelected && styles.radioOuterActive]}>
                    {isSelected && <View style={styles.radioInner} />}
                  </View>
                  <Text style={[styles.reasonText, isSelected && styles.reasonTextActive]}>{reason}</Text>
                </TouchableOpacity>
              );
            })}

            {selectedReason === 'Other' && (
              <TextInput
                style={styles.otherInput}
                placeholder="Please tell us more..."
                placeholderTextColor={COLORS.textMuted}
                multiline
                textAlignVertical="top"
                value={otherReason}
                onChangeText={setOtherReason}
                editable={!isLoading}
              />
            )}
          </ScrollView>

          <TouchableOpacity
            style={[styles.confirmBtn, isConfirmDisabled && styles.confirmBtnDisabled]}
            onPress={handleConfirm}
            disabled={isConfirmDisabled}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={[styles.confirmBtnText, isConfirmDisabled && styles.confirmBtnTextDisabled]}>
                Confirm Cancellation
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginBottom: 16,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    backgroundColor: '#fff',
  },
  reasonRowActive: {
    borderColor: COLORS.danger,
    backgroundColor: COLORS.dangerLight,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.border,
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: {
    borderColor: COLORS.danger,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.danger,
  },
  reasonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    flex: 1,
  },
  reasonTextActive: {
    color: COLORS.danger,
  },
  otherInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textPrimary,
    height: 90,
    marginBottom: 12,
  },
  confirmBtn: {
    marginTop: 8,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    backgroundColor: COLORS.danger,
  },
  confirmBtnDisabled: {
    backgroundColor: COLORS.borderLight,
  },
  confirmBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  confirmBtnTextDisabled: {
    color: COLORS.textMuted,
  },
});

export default CancelJobModal;
