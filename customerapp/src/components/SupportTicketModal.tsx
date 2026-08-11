import React, { useState } from 'react';
import { View, Text, Modal, TextInput, TouchableOpacity, ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Keyboard, TouchableWithoutFeedback } from 'react-native';
import { LucideIcon } from '../components/LucideIcon';
import apiClient from '../api/client';

type Props = {
  visible: boolean;
  onClose: () => void;
  userId?: string;
  workerId?: string;
};

const SupportTicketModal: React.FC<Props> = ({ visible, onClose, userId, workerId }) => {
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async () => {
    if (!subject.trim() || !description.trim()) {
      Alert.alert('Validation Error', 'Please enter both subject and description.');
      return;
    }

    setIsLoading(true);
    try {
      await apiClient.post('/tickets', {
        subject: subject.trim(),
        description: description.trim(),
        userId,
        workerId,
        issueType: 'Service Issue'
      });
      
      Alert.alert('Ticket Submitted', 'Our support team will review your ticket and get back to you shortly.');
      setSubject('');
      setDescription('');
      onClose();
    } catch (error: any) {
      Alert.alert('Submission Failed', error.response?.data?.message || error.message || 'Could not submit ticket.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <KeyboardAvoidingView 
          style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'flex-end' }} 
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View className="bg-white rounded-t-3xl min-h-[50%] p-6 shadow-2xl">
            <View className="flex-row justify-between items-center mb-5">
              <View className="flex-row items-center">
                <View className="bg-orange-100 p-2 rounded-xl mr-3">
                  <LucideIcon name="FileText" size={20} color="#f97316" />
                </View>
                <Text className="text-slate-800 font-extrabold text-xl">Raise a Ticket</Text>
              </View>
              <TouchableOpacity onPress={onClose} className="p-2 bg-slate-100 rounded-full">
                <LucideIcon name="X" size={18} color="#64748b" />
              </TouchableOpacity>
            </View>

            <Text className="text-slate-600 font-medium text-sm mb-1">Subject</Text>
            <View className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 mb-4">
              <TextInput
                value={subject}
                onChangeText={setSubject}
                placeholder="E.g. Service not started"
                placeholderTextColor="#94a3b8"
                className="text-slate-800 text-sm font-medium"
              />
            </View>

            <Text className="text-slate-600 font-medium text-sm mb-1">Description</Text>
            <View className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 mb-6 h-32">
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Describe the issue in detail..."
                placeholderTextColor="#94a3b8"
                className="text-slate-800 text-sm h-full"
                multiline
                textAlignVertical="top"
              />
            </View>

            <TouchableOpacity 
              onPress={handleSubmit}
              disabled={isLoading || !subject.trim() || !description.trim()}
              className={`py-4 rounded-xl items-center shadow-sm ${(!subject.trim() || !description.trim()) ? 'bg-slate-200' : 'bg-primary-brand'}`}
            >
              {isLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text className="text-white font-bold text-base">Submit Ticket</Text>
              )}
            </TouchableOpacity>
            
            {Platform.OS === 'ios' && <View className="h-6" />}
          </View>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

export default SupportTicketModal;
