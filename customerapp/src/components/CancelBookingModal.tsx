import React, { useState } from 'react';
import { View, Text, Modal, TouchableOpacity, ScrollView, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import LucideIcon from './LucideIcon';

interface CancelBookingModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  isLoading?: boolean;
}

const CANCEL_REASONS = [
  "Helper is taking too long to arrive",
  "Partner is unprofessional or rude",
  "Partner lacks necessary tools/skills",
  "Price negotiation/extras issue",
  "Changed my mind",
  "Partner requested cancellation",
  "Other"
];

export default function CancelBookingModal({ visible, onClose, onConfirm, isLoading = false }: CancelBookingModalProps) {
  const [selectedReason, setSelectedReason] = useState<string | null>(null);
  const [otherReason, setOtherReason] = useState('');

  const handleConfirm = () => {
    if (selectedReason === 'Other') {
      onConfirm(`Other: ${otherReason}`);
    } else if (selectedReason) {
      onConfirm(selectedReason);
    }
  };

  const isConfirmDisabled = !selectedReason || (selectedReason === 'Other' && otherReason.trim().length === 0) || isLoading;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 justify-end bg-black/50"
      >
        <View className="bg-white rounded-t-3xl p-5 max-h-[80%]">
          <View className="flex-row justify-between items-center mb-4">
            <Text className="text-xl font-bold text-slate-900">Cancel Booking</Text>
            <TouchableOpacity onPress={onClose} disabled={isLoading}>
              <LucideIcon name="X" size={24} color="#64748b" />
            </TouchableOpacity>
          </View>
          
          <Text className="text-slate-600 mb-4 font-medium">Please select a reason for cancelling this booking. This helps us improve our service.</Text>

          <ScrollView className="mb-4" showsVerticalScrollIndicator={false}>
            {CANCEL_REASONS.map((reason) => (
              <TouchableOpacity
                key={reason}
                className={`flex-row items-center p-4 rounded-xl mb-3 border ${
                  selectedReason === reason ? 'border-primary-brand bg-primary-brand/5' : 'border-slate-200 bg-white'
                }`}
                onPress={() => setSelectedReason(reason)}
                disabled={isLoading}
              >
                <View className={`w-5 h-5 rounded-full border-2 mr-3 items-center justify-center ${
                  selectedReason === reason ? 'border-primary-brand' : 'border-slate-300'
                }`}>
                  {selectedReason === reason && <View className="w-2.5 h-2.5 rounded-full bg-primary-brand" />}
                </View>
                <Text className={`font-semibold ${selectedReason === reason ? 'text-primary-brand' : 'text-slate-700'}`}>
                  {reason}
                </Text>
              </TouchableOpacity>
            ))}

            {selectedReason === 'Other' && (
              <TextInput
                className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-slate-800 font-medium h-24 mb-4"
                placeholder="Please tell us more..."
                placeholderTextColor="#94a3b8"
                multiline
                textAlignVertical="top"
                value={otherReason}
                onChangeText={setOtherReason}
                editable={!isLoading}
              />
            )}
          </ScrollView>

          <View className="pt-2">
            <TouchableOpacity
              className={`p-4 rounded-xl flex-row justify-center items-center ${
                isConfirmDisabled ? 'bg-slate-200' : 'bg-red-500'
              }`}
              onPress={handleConfirm}
              disabled={isConfirmDisabled}
            >
              <Text className={`font-bold text-lg ${isConfirmDisabled ? 'text-slate-400' : 'text-white'}`}>
                {isLoading ? 'Cancelling...' : 'Confirm Cancellation'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
