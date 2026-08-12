import React, { useState } from 'react';
import { View, Text, Modal, TextInput, TouchableOpacity, ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Keyboard, TouchableWithoutFeedback, StyleSheet } from 'react-native';
import { LucideIcon } from './LucideIcon';
import { api as apiClient } from '../lib/api';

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
          <View style={styles.card}>
            <View style={styles.headerRow}>
              <View style={styles.badgeRow}>
                <View style={styles.iconBg}>
                  <LucideIcon name="FileText" size={20} color="#f97316" />
                </View>
                <Text style={styles.title}>Raise a Ticket</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <LucideIcon name="X" size={18} color="#64748b" />
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Subject</Text>
            <View style={styles.inputWrap}>
              <TextInput
                value={subject}
                onChangeText={setSubject}
                placeholder="E.g. Address not found"
                placeholderTextColor="#94a3b8"
                style={styles.textInput}
              />
            </View>

            <Text style={styles.label}>Description</Text>
            <View style={[styles.inputWrap, { height: 110 }]}>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Describe the issue in detail..."
                placeholderTextColor="#94a3b8"
                style={[styles.textInput, { height: '100%', textAlignVertical: 'top' }]}
                multiline
              />
            </View>

            <TouchableOpacity 
              onPress={handleSubmit}
              disabled={isLoading || !subject.trim() || !description.trim()}
              style={[
                styles.submitBtn,
                { backgroundColor: (!subject.trim() || !description.trim()) ? '#CBD5E1' : '#083281' }
              ]}
            >
              {isLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitText}>Submit Ticket</Text>
              )}
            </TouchableOpacity>
            
            {Platform.OS === 'ios' && <View style={{ height: 24 }} />}
          </View>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    minHeight: '45%'
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  iconBg: {
    backgroundColor: '#FFEDD5',
    padding: 8,
    borderRadius: 12,
    marginRight: 12
  },
  title: {
    color: '#1E293B',
    fontWeight: '800',
    fontSize: 20
  },
  closeBtn: {
    padding: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 20
  },
  label: {
    color: '#475569',
    fontWeight: '600',
    fontSize: 14,
    marginBottom: 6
  },
  inputWrap: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16
  },
  textInput: {
    color: '#1E293B',
    fontSize: 14,
    fontWeight: '500'
  },
  submitBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 8
  },
  submitText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16
  }
});

export default SupportTicketModal;
