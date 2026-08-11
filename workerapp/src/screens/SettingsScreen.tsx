import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Modal, TextInput, Alert, RefreshControl } from 'react-native';
import { COLORS } from '../theme/colors';
import { Card, Button } from '../components/UI';
import { ChevronLeftIcon, SettingsIcon, GlobeIcon, BellIcon, MoonIcon, LockIcon, ShieldIcon, AlertTriangleIcon } from '../components/CustomIcons';
import { useWorkerStore } from '../store/workerStore';

interface SettingsScreenProps {
  onBack: () => void;
  onNavigateTo?: (screen: string) => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ onBack, onNavigateTo }) => {
  const { logout, refreshWorker, preferences, setPreferences } = useWorkerStore();

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshWorker();
    setRefreshing(false);
  }, [refreshWorker]);

  const togglePushNotifications = (val: boolean) => setPreferences({ pushNotifications: val });
  const toggleAlarmSound = (val: boolean) => setPreferences({ alarmSound: val });

  // Other mock states
  const [darkModeEnabled, setDarkModeEnabled] = useState(false);
  const [locationServices, setLocationServices] = useState(true);
  const [autoAcceptJobs, setAutoAcceptJobs] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState('English');

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const languages = ['English', 'Hindi', 'Telugu', 'Tamil', 'Kannada'];

  const handlePasswordSubmit = () => {
    if (!oldPassword || !newPassword) {
      Alert.alert('Error', 'Please fill all password fields');
      return;
    }
    Alert.alert('Success', 'Your password has been updated securely.');
    setShowPasswordModal(false);
    setOldPassword('');
    setNewPassword('');
  };

  const handleDeleteAccount = () => {
    setShowDeleteModal(false);
    logout();
    if (onNavigateTo) {
      onNavigateTo('Welcome');
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <ChevronLeftIcon color={COLORS.textPrimary} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings & Language</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView 
        style={styles.scroll} 
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
      >
        
        {/* Language Section */}
        <Text style={styles.sectionTitle}>App Language</Text>
        <Card style={styles.card}>
          {languages.map((lang, index) => (
            <TouchableOpacity 
              key={lang} 
              style={[styles.row, index < languages.length - 1 && styles.borderBottom]}
              onPress={() => setSelectedLanguage(lang)}
            >
              <View style={styles.rowLeft}>
                <GlobeIcon color={selectedLanguage === lang ? COLORS.primary : COLORS.textSecondary} size={20} />
                <Text style={[styles.rowText, selectedLanguage === lang && styles.rowTextActive]}>{lang}</Text>
              </View>
              <View style={styles.radioContainer}>
                {selectedLanguage === lang && <View style={styles.radioInner} />}
              </View>
            </TouchableOpacity>
          ))}
        </Card>

        {/* Preferences Section */}
        <Text style={styles.sectionTitle}>Preferences</Text>
        <Card style={styles.card}>
          <View style={[styles.row, styles.borderBottom]}>
            <View style={styles.rowLeft}>
              <BellIcon color={COLORS.textSecondary} size={20} />
              <Text style={styles.rowText}>Push Notifications</Text>
            </View>
            <Switch 
              value={preferences.pushNotifications} 
              onValueChange={togglePushNotifications} 
              trackColor={{ false: COLORS.borderLight, true: COLORS.primaryLight }}
              thumbColor={preferences.pushNotifications ? COLORS.primary : '#f4f3f4'}
            />
          </View>

          <View style={[styles.row, styles.borderBottom]}>
            <View style={styles.rowLeft}>
              <BellIcon color={COLORS.textSecondary} size={20} />
              <Text style={styles.rowText}>Job Alarm Sound</Text>
            </View>
            <Switch 
              value={preferences.alarmSound} 
              onValueChange={toggleAlarmSound} 
              trackColor={{ false: COLORS.borderLight, true: COLORS.primaryLight }}
              thumbColor={preferences.alarmSound ? COLORS.primary : '#f4f3f4'}
            />
          </View>

          <View style={[styles.row, styles.borderBottom]}>
            <View style={styles.rowLeft}>
              <MoonIcon color={COLORS.textSecondary} size={20} />
              <Text style={styles.rowText}>Dark Mode</Text>
            </View>
            <Switch 
              value={darkModeEnabled} 
              onValueChange={setDarkModeEnabled} 
              trackColor={{ false: COLORS.borderLight, true: COLORS.primaryLight }}
              thumbColor={darkModeEnabled ? COLORS.primary : '#f4f3f4'}
            />
          </View>

          <View style={[styles.row, styles.borderBottom]}>
            <View style={styles.rowLeft}>
              <SettingsIcon color={COLORS.textSecondary} size={20} />
              <Text style={styles.rowText}>Location Services</Text>
            </View>
            <Switch 
              value={locationServices} 
              onValueChange={setLocationServices} 
              trackColor={{ false: COLORS.borderLight, true: COLORS.primaryLight }}
              thumbColor={locationServices ? COLORS.primary : '#f4f3f4'}
            />
          </View>

          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <LockIcon color={COLORS.textSecondary} size={20} />
              <Text style={styles.rowText}>Auto-Accept Jobs</Text>
            </View>
            <Switch 
              value={autoAcceptJobs} 
              onValueChange={setAutoAcceptJobs} 
              trackColor={{ false: COLORS.borderLight, true: COLORS.primaryLight }}
              thumbColor={autoAcceptJobs ? COLORS.primary : '#f4f3f4'}
            />
          </View>
        </Card>

        {/* Account Actions Section */}
        <Text style={styles.sectionTitle}>Account Actions</Text>
        <Card style={styles.card}>
          <TouchableOpacity style={[styles.row, styles.borderBottom]} onPress={() => setShowPasswordModal(true)}>
            <Text style={[styles.rowText, { color: COLORS.textPrimary }]}>Change Password</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.row, styles.borderBottom]} onPress={() => setShowPrivacyModal(true)}>
            <Text style={[styles.rowText, { color: COLORS.textPrimary }]}>Privacy Policy</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.row} onPress={() => setShowDeleteModal(true)}>
            <Text style={[styles.rowText, { color: COLORS.danger }]}>Delete Account</Text>
          </TouchableOpacity>
        </Card>

        <Text style={styles.versionText}>Needs2U Partner App v1.0.0</Text>

      </ScrollView>

      {/* Password Modal */}
      <Modal visible={showPasswordModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalIconCircle}>
              <LockIcon color={COLORS.primary} size={32} />
            </View>
            <Text style={styles.modalTitle}>Change Password</Text>
            <Text style={styles.modalSub}>Enter your current password and a new one.</Text>
            
            <TextInput
              style={styles.input}
              placeholder="Current Password"
              secureTextEntry
              value={oldPassword}
              onChangeText={setOldPassword}
            />
            <TextInput
              style={styles.input}
              placeholder="New Password"
              secureTextEntry
              value={newPassword}
              onChangeText={setNewPassword}
            />

            <Button title="Update Password" onPress={handlePasswordSubmit} style={{ width: '100%', marginBottom: 12 }} />
            <Button title="Cancel" variant="outline" onPress={() => setShowPasswordModal(false)} style={{ width: '100%' }} />
          </View>
        </View>
      </Modal>

      {/* Privacy Policy Modal */}
      <Modal visible={showPrivacyModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '80%' }]}>
            <View style={styles.modalIconCircle}>
              <ShieldIcon color={COLORS.primary} size={32} />
            </View>
            <Text style={styles.modalTitle}>Privacy Policy</Text>
            <ScrollView style={{ marginVertical: 16 }}>
              <Text style={styles.privacyText}>
                Your privacy is critically important to us. Needs2U handles your personal data, location data, and background check information with the utmost security.{'\n\n'}
                1. Location Data: Used only when online to match you with nearby jobs.{'\n'}
                2. Payment Info: Securely encrypted and never shared with third parties.{'\n'}
                3. Communication: Your direct number is masked when communicating with customers to protect your privacy.
              </Text>
            </ScrollView>
            <Button title="I Understand" onPress={() => setShowPrivacyModal(false)} style={{ width: '100%' }} />
          </View>
        </View>
      </Modal>

      {/* Delete Account Modal */}
      <Modal visible={showDeleteModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={[styles.modalIconCircle, { backgroundColor: COLORS.danger + '20', borderColor: COLORS.danger }]}>
              <AlertTriangleIcon color={COLORS.danger} size={32} />
            </View>
            <Text style={styles.modalTitle}>Delete Account?</Text>
            <Text style={styles.modalSub}>This action is permanent and cannot be undone. All your ratings, earnings history, and profile data will be permanently removed.</Text>
            
            <Button title="Yes, Delete My Account" variant="danger" onPress={handleDeleteAccount} style={{ width: '100%', marginBottom: 12, marginTop: 16 }} />
            <Button title="Cancel" variant="outline" onPress={() => setShowDeleteModal(false)} style={{ width: '100%' }} />
          </View>
        </View>
      </Modal>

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
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderColor: COLORS.borderLight,
  },
  backBtn: {
    padding: 8,
    marginLeft: -8,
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
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textSecondary,
    marginLeft: 8,
    marginBottom: 8,
    marginTop: 16,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  card: {
    padding: 0,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 16,
    backgroundColor: COLORS.surface,
  },
  borderBottom: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginLeft: 12,
  },
  rowTextActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  radioContainer: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.primary,
  },
  versionText: {
    textAlign: 'center',
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 32,
    marginBottom: 16,
    fontWeight: '600',
  },
  
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 24,
    width: '100%',
    alignItems: 'center',
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
  modalIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
  },
  modalSub: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  input: {
    width: '100%',
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    marginBottom: 12,
    color: COLORS.textPrimary,
  },
  privacyText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 22,
  }
});
