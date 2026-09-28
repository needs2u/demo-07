import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Modal, TextInput, Alert, RefreshControl, KeyboardAvoidingView, Platform } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { COLORS } from '../theme/colors';
import { Card, Button } from '../components/UI';
import { ChevronLeftIcon, SettingsIcon, GlobeIcon, BellIcon, LockIcon, ShieldIcon } from '../components/CustomIcons';
import { DeleteAccountModal } from '../components/DeleteAccountModal';
import { useWorkerStore } from '../store/workerStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../constants/translations';
import { useResponsive } from '../lib/useResponsive';
import Constants from 'expo-constants';

// Read from the installed build (app.json "version" / android.versionCode),
// so the Settings label can't drift from what's on the Play Store again.
const APP_VERSION = Constants.expoConfig?.version || '';
const APP_BUILD = Platform.OS === 'android' ? Constants.expoConfig?.android?.versionCode : Constants.expoConfig?.ios?.buildNumber;
const APP_VERSION_LABEL = APP_VERSION ? `v${APP_VERSION}${APP_BUILD ? ` (${APP_BUILD})` : ''}` : '';

interface SettingsScreenProps {
  onBack: () => void;
  onNavigateTo?: (screen: string) => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ onBack, onNavigateTo }) => {
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const { logout, refreshWorker, preferences, setPreferences } = useWorkerStore(
    useShallow((state) => ({
      logout: state.logout,
      refreshWorker: state.refreshWorker,
      preferences: state.preferences,
      setPreferences: state.setPreferences,
    }))
  );
  const { t } = useTranslation();

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshWorker();
    setRefreshing(false);
  }, [refreshWorker]);

  const togglePushNotifications = (val: boolean) => setPreferences({ pushNotifications: val });
  const toggleAlarmSound = (val: boolean) => setPreferences({ alarmSound: val });
  const toggleLocationServices = (val: boolean) => setPreferences({ locationServices: val });
  const toggleAutoAcceptJobs = (val: boolean) => setPreferences({ autoAcceptJobs: val });
  const selectLanguage = (lang: string) => setPreferences({ language: lang });

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const languages: Array<{ value: string; labelKey: string }> = [
    { value: 'English', labelKey: 'language_english' },
    { value: 'Hindi', labelKey: 'language_hindi' },
    { value: 'Telugu', labelKey: 'language_telugu' },
    { value: 'Tamil', labelKey: 'language_tamil' },
    { value: 'Kannada', labelKey: 'language_kannada' },
    { value: 'Malayalam', labelKey: 'language_malayalam' },
  ];

  // Sign-in for this app is OTP-only (send-otp + verify-otp) — no password
  // is ever used to log in, and the backend has no password-change route.
  // This used to accept any two non-empty fields and claim success, telling
  // the worker their password changed when nothing happened anywhere.
  const handlePasswordSubmit = () => {
    Alert.alert(
      t('settings_change_password'),
      'This app signs you in with a one-time code sent to your email — there\'s no password to change. If you\'re having trouble signing in, use "Send Verification Code" on the login screen.',
    );
    setShowPasswordModal(false);
    setOldPassword('');
    setNewPassword('');
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, centerOnTablet]}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <ChevronLeftIcon color={COLORS.textPrimary} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('settings_title')}</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAwareScrollView
        style={[styles.scroll, centerOnTablet]}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
        enableOnAndroid
        keyboardShouldPersistTaps="handled"
        extraScrollHeight={20}
      >

        {/* Language Section */}
        <Text style={styles.sectionTitle}>{t('settings_app_language')}</Text>
        <Card style={styles.card}>
          {languages.map((lang, index) => (
            <TouchableOpacity
              key={lang.value}
              style={[styles.row, index < languages.length - 1 && styles.borderBottom]}
              onPress={() => selectLanguage(lang.value)}
            >
              <View style={styles.rowLeft}>
                <GlobeIcon color={preferences.language === lang.value ? COLORS.primary : COLORS.textSecondary} size={20} />
                <Text style={[styles.rowText, preferences.language === lang.value && styles.rowTextActive]}>{t(lang.labelKey)}</Text>
              </View>
              <View style={styles.radioContainer}>
                {preferences.language === lang.value && <View style={styles.radioInner} />}
              </View>
            </TouchableOpacity>
          ))}
        </Card>

        {/* Preferences Section */}
        <Text style={styles.sectionTitle}>{t('settings_preferences')}</Text>
        <Card style={styles.card}>
          <View style={[styles.row, styles.borderBottom]}>
            <View style={styles.rowLeft}>
              <BellIcon color={COLORS.textSecondary} size={20} />
              <Text style={styles.rowText}>{t('settings_push_notifications')}</Text>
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
              <Text style={styles.rowText}>{t('settings_job_alarm_sound')}</Text>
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
              <SettingsIcon color={COLORS.textSecondary} size={20} />
              <Text style={styles.rowText}>{t('settings_location_services')}</Text>
            </View>
            <Switch
              value={preferences.locationServices}
              onValueChange={toggleLocationServices}
              trackColor={{ false: COLORS.borderLight, true: COLORS.primaryLight }}
              thumbColor={preferences.locationServices ? COLORS.primary : '#f4f3f4'}
            />
          </View>

          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <LockIcon color={COLORS.textSecondary} size={20} />
              <Text style={styles.rowText}>{t('settings_auto_accept_jobs')}</Text>
            </View>
            <Switch
              value={preferences.autoAcceptJobs}
              onValueChange={toggleAutoAcceptJobs}
              trackColor={{ false: COLORS.borderLight, true: COLORS.primaryLight }}
              thumbColor={preferences.autoAcceptJobs ? COLORS.primary : '#f4f3f4'}
            />
          </View>
        </Card>

        {/* Account Actions Section */}
        <Text style={styles.sectionTitle}>{t('settings_account_actions')}</Text>
        <Card style={styles.card}>
          <TouchableOpacity style={[styles.row, styles.borderBottom]} onPress={() => setShowPasswordModal(true)}>
            <Text style={[styles.rowText, { color: COLORS.textPrimary }]}>{t('settings_change_password')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.row, styles.borderBottom]} onPress={() => setShowPrivacyModal(true)}>
            <Text style={[styles.rowText, { color: COLORS.textPrimary }]}>{t('settings_privacy_policy')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.row} onPress={() => setShowDeleteModal(true)}>
            <Text style={[styles.rowText, { color: COLORS.danger }]}>{t('settings_delete_account')}</Text>
          </TouchableOpacity>
        </Card>

        <Text style={styles.versionText}>{t('settings_version')} {APP_VERSION_LABEL}</Text>

      </KeyboardAwareScrollView>

      {/* Password Modal */}
      <Modal visible={showPasswordModal} transparent animationType="slide">
        <KeyboardAvoidingView
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.modalContent}>
              <View style={styles.modalIconCircle}>
                <LockIcon color={COLORS.primary} size={32} />
              </View>
              <Text style={styles.modalTitle}>{t('settings_change_password')}</Text>
              <Text style={styles.modalSub}>{t('settings_change_password_desc')}</Text>

              <TextInput
                style={styles.input}
                placeholder={t('settings_current_password')}
                secureTextEntry
                value={oldPassword}
                onChangeText={setOldPassword}
              />
              <TextInput
                style={styles.input}
                placeholder={t('settings_new_password')}
                secureTextEntry
                value={newPassword}
                onChangeText={setNewPassword}
              />

              <Button title={t('settings_update_password')} onPress={handlePasswordSubmit} style={{ width: '100%', marginBottom: 12 }} />
              <Button title={t('cancel')} variant="outline" onPress={() => setShowPasswordModal(false)} style={{ width: '100%' }} />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* Privacy Policy Modal */}
      <Modal visible={showPrivacyModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '80%' }]}>
            <View style={styles.modalIconCircle}>
              <ShieldIcon color={COLORS.primary} size={32} />
            </View>
            <Text style={styles.modalTitle}>{t('settings_privacy_policy')}</Text>
            <ScrollView style={{ marginVertical: 16 }}>
              <Text style={styles.privacyText}>{t('settings_privacy_body')}</Text>
            </ScrollView>
            <Button title={t('settings_i_understand')} onPress={() => setShowPrivacyModal(false)} style={{ width: '100%' }} />
          </View>
        </View>
      </Modal>

      {/* Delete Account Modal — was a local fake confirm that just logged
          out (leaving the full worker record — profile, KYC, bank info,
          bookings — untouched in the database, reappearing on next login).
          Uses the same real deletion-request flow (admin approval, 30-day
          window) that ProfileScreen already wires up correctly. */}
      <DeleteAccountModal visible={showDeleteModal} onClose={() => setShowDeleteModal(false)} />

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
    maxWidth: 400,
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
