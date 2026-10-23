import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { COLORS } from '../theme/colors';
import { SheetTop } from '../components/UI';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  UserIcon,
  SettingsIcon,
  PhoneIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  LockIcon,
} from '../components/CustomIcons';
import { DeleteAccountModal } from '../components/DeleteAccountModal';
import { useWorkerStore } from '../store/workerStore';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from '../constants/translations';
import { resolveImageUrl } from '../lib/api';
import { useResponsive } from '../lib/useResponsive';

interface AccountSettingsScreenProps {
  onBack: () => void;
  onNavigateTo: (screen: string) => void;
}

// "Manage account" sub-page, reached from Profile. Holds the account-level
// actions that don't belong on the main Profile page: editing profile
// details, and the account-deletion request (kept in its own danger zone at
// the bottom, the way Uber/Swiggy/Urban Company lay out their account pages).
export const AccountSettingsScreen: React.FC<AccountSettingsScreenProps> = ({ onBack, onNavigateTo }) => {
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const { worker } = useWorkerStore(useShallow((state) => ({ worker: state.worker })));
  const { t } = useTranslation();
  const [showDeleteModal, setShowDeleteModal] = React.useState(false);

  // The API sends Mongo's createdAt timestamp, which the Worker type omits.
  const createdAt = (worker as { createdAt?: string } | null)?.createdAt;
  const memberSince = createdAt
    ? new Date(createdAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
    : null;

  const renderRow = (
    icon: React.ReactNode,
    iconBg: string,
    label: string,
    sub: string,
    onPress: () => void,
    isLast = false,
  ) => (
    <TouchableOpacity style={[styles.row, !isLast && styles.rowDivider]} onPress={onPress} activeOpacity={0.7}>
      <View style={[styles.rowIcon, { backgroundColor: iconBg }]}>{icon}</View>
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowSub} numberOfLines={1}>{sub}</Text>
      </View>
      <ChevronRightIcon color={COLORS.textMuted} size={16} />
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, centerOnTablet]}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <ChevronLeftIcon color="#FFFFFF" size={24} strokeWidth={2.5} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Manage Account</Text>
        <View style={{ width: 40 }} />
      </View>
      <SheetTop />

      <ScrollView style={[styles.scroll, centerOnTablet]} contentContainerStyle={styles.scrollContent}>
        {/* Account summary */}
        <TouchableOpacity style={styles.summaryCard} onPress={() => onNavigateTo('EditProfile')} activeOpacity={0.85}>
          <View style={styles.avatar}>
            {worker?.avatar && worker.avatar.length > 5 ? (
              <Image source={{ uri: resolveImageUrl(worker.avatar) }} style={styles.avatarImage} />
            ) : (
              <UserIcon color={COLORS.textMuted} size={30} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryName} numberOfLines={1}>{worker?.name || t('profile_worker_name_fallback')}</Text>
            <View style={styles.summaryMetaRow}>
              <PhoneIcon color={COLORS.textSecondary} size={12} />
              <Text style={styles.summaryMeta} numberOfLines={1}>{worker?.phone || t('profile_phone_fallback')}</Text>
            </View>
            {worker?.email ? <Text style={styles.summaryMeta} numberOfLines={1}>{worker.email}</Text> : null}
            <View style={styles.badgeRow}>
              {worker?.isVerified ? (
                <View style={[styles.badge, { backgroundColor: COLORS.successLight }]}>
                  <CheckCircleIcon color={COLORS.success} size={11} />
                  <Text style={[styles.badgeText, { color: COLORS.success }]}>Verified Partner</Text>
                </View>
              ) : (
                <View style={[styles.badge, { backgroundColor: COLORS.warningLight }]}>
                  <Text style={[styles.badgeText, { color: COLORS.warning }]}>Verification pending</Text>
                </View>
              )}
              {memberSince ? <Text style={styles.memberSince}>Since {memberSince}</Text> : null}
            </View>
          </View>
        </TouchableOpacity>

        {/* Profile */}
        <Text style={styles.sectionTitle}>Profile</Text>
        <View style={styles.card}>
          {renderRow(
            <UserIcon color="#7C3AED" size={18} />, '#F3EEFF',
            t('menu_edit_profile'), t('menu_edit_profile_sub'),
            () => onNavigateTo('EditProfile'),
            true,
          )}
        </View>

        {/* Preferences & privacy */}
        <Text style={styles.sectionTitle}>Preferences & Security</Text>
        <View style={styles.card}>
          {renderRow(
            <SettingsIcon color="#475569" size={18} />, '#F1F5F9',
            t('settings_title'), 'Language, notifications & job alerts',
            () => onNavigateTo('Settings'),
          )}
          <View style={styles.row}>
            <View style={[styles.rowIcon, { backgroundColor: '#EEF3FE' }]}>
              <LockIcon color={COLORS.accent} size={18} />
            </View>
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>Sign-in method</Text>
              <Text style={styles.rowSub}>SMS code to mobile — no password to manage</Text>
            </View>
          </View>
        </View>

        {/* Danger zone */}
        <Text style={[styles.sectionTitle, { color: COLORS.danger }]}>Danger Zone</Text>
        <View style={[styles.card, styles.dangerCard]}>
          <View style={styles.dangerHead}>
            <View style={[styles.rowIcon, { backgroundColor: COLORS.dangerLight }]}>
              <AlertTriangleIcon color={COLORS.danger} size={18} />
            </View>
            <View style={styles.rowText}>
              <Text style={styles.rowLabel}>{t('settings_delete_account')}</Text>
              <Text style={styles.dangerBody}>
                Deletion needs admin approval — your account stays usable until then. Once approved,
                your profile, jobs and earnings stay on file for 30 days, then are permanently erased.
              </Text>
            </View>
          </View>
          <TouchableOpacity style={styles.dangerBtn} onPress={() => setShowDeleteModal(true)} activeOpacity={0.8}>
            <Text style={styles.dangerBtnText}>Request Account Deletion</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <DeleteAccountModal visible={showDeleteModal} onClose={() => setShowDeleteModal(false)} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F6F9FE',
  },
  header: {
    backgroundColor: '#0B2A6F',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    padding: 8,
    marginLeft: -8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    flex: 1,
    marginLeft: 4,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    shadowColor: '#14336B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginRight: 14,
  },
  avatarImage: {
    width: 60,
    height: 60,
  },
  summaryName: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  summaryMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  summaryMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  memberSince: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.textSecondary,
    marginLeft: 6,
    marginBottom: 8,
    marginTop: 22,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  rowText: {
    flex: 1,
    marginRight: 8,
  },
  rowLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  rowSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  dangerCard: {
    borderColor: COLORS.dangerLight,
    padding: 14,
  },
  dangerHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  dangerBody: {
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  dangerBtn: {
    marginTop: 14,
    borderWidth: 1.5,
    borderColor: COLORS.danger,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  dangerBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.danger,
  },
});
