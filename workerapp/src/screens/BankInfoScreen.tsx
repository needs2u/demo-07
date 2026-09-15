import React, { useState, useEffect, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity,
  RefreshControl
} from 'react-native';
import { COLORS } from '../theme/colors';
import { Card, Input, Button, Badge } from '../components/UI';
import { 
  BuildingIcon, 
  CheckCircleIcon,
  ShieldIcon,
  WalletIcon
} from '../components/CustomIcons';
import { useWorkerStore } from '../store/workerStore';
import { useShallow } from 'zustand/react/shallow';
import { getWorkerBankInfo, updateWorkerBankInfo } from '../lib/api';
import { useResponsive } from '../lib/useResponsive';

interface BankInfoScreenProps {
  onBack: () => void;
}

export const BankInfoScreen: React.FC<BankInfoScreenProps> = ({ onBack }) => {
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const { worker, refreshWorker } = useWorkerStore(
    useShallow((state) => ({
      worker: state.worker,
      refreshWorker: state.refreshWorker,
    }))
  );
  // Was missing entirely on this screen too — same gap as onboarding's
  // submit handler (now fixed), just here it means a worker EDITING their
  // bank details later had no way to set/see this field either.
  const [accountHolderName, setAccountHolderName] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [upiId, setUpiId] = useState('');
  const [status, setStatus] = useState('Pending');
  // Backend now stores why a rejection happened — nothing here showed it,
  // so a rejected worker had no idea what to fix.
  const [rejectionReason, setRejectionReason] = useState('');
  
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (worker?._id) {
      getWorkerBankInfo(worker._id)
        .then(data => {
          if (data) {
            setAccountHolderName(data.accountHolderName || '');
            setBankName(data.bankName || '');
            setAccountNumber(data.accountNumber || '');
            setIfscCode(data.ifscCode || '');
            setUpiId(data.upiId || '');
            setStatus(data.status || 'Pending');
            setRejectionReason(data.rejectionReason || '');
            // If no bank name is saved yet, open directly in edit mode
            if (!data.bankName) {
              setIsEditing(true);
            }
          }
        })
        .catch(err => console.log('Error fetching Bank Info:', err))
        .finally(() => setFetching(false));
    }
  }, [worker?._id]);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshWorker();
    if (worker?._id) {
      try {
        const data = await getWorkerBankInfo(worker._id);
        if (data) {
          setAccountHolderName(data.accountHolderName || '');
          setBankName(data.bankName || '');
          setAccountNumber(data.accountNumber || '');
          setIfscCode(data.ifscCode || '');
          setUpiId(data.upiId || '');
          setStatus(data.status || 'Pending');
          setRejectionReason(data.rejectionReason || '');
        }
      } catch (err) {
        console.log('Error refreshing Bank Info:', err);
      }
    }
    setRefreshing(false);
  }, [refreshWorker, worker?._id]);

  const handleSave = async () => {
    if (!worker?._id) return;
    if (!accountHolderName.trim() || !bankName.trim() || !accountNumber.trim() || !ifscCode.trim()) {
      alert('Please fill in Account Holder Name, Bank Name, Account Number, and IFSC Code.');
      return;
    }
    setLoading(true);
    try {
      await updateWorkerBankInfo(worker._id, { accountHolderName, bankName, accountNumber, ifscCode, upiId });
      setStatus('Pending'); // Switch to pending validation after an update
      await refreshWorker();
      setIsEditing(false);
      alert('Bank Information saved and submitted for verification!');
    } catch (err) {
      alert('Failed to update Bank Information');
    } finally {
      setLoading(false);
    }
  };

  const isEditable = isEditing || !bankName || status !== 'Verified';

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, centerOnTablet]}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Text style={{ fontSize: 24, color: COLORS.textPrimary }}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Bank Settlement Info</Text>
        <TouchableOpacity 
          onPress={() => setIsEditing(!isEditing)}
          style={{ backgroundColor: COLORS.primaryLight, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
        >
          <Text style={{ color: COLORS.primary, fontWeight: '700', fontSize: 12 }}>
            {isEditing ? 'Cancel' : 'Edit ✏️'}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={[styles.scroll, centerOnTablet]}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
      >
        
        {/* Virtual Bank Card Aesthetic */}
        <View style={styles.bankCard}>
          <View style={styles.bankCardHeader}>
            <View>
              <Text style={styles.bankCardSub}>NEEDS2U SETTLEMENT ACCOUNT</Text>
              <Text style={styles.bankCardTitle}>{bankName || 'BANK NAME'}</Text>
            </View>
            <BuildingIcon color="rgba(255,255,255,0.4)" size={40} />
          </View>
          <View style={styles.bankCardBody}>
            <Text style={styles.bankCardSub}>A/C NUMBER</Text>
            <Text style={styles.bankCardData}>
              {accountNumber ? `•••• •••• ${accountNumber.slice(-4) || '****'}` : '•••• •••• ****'}
            </Text>
            <View style={styles.bankCardRow}>
              <View>
                <Text style={styles.bankCardSub}>IFSC CODE</Text>
                <Text style={styles.bankCardSubData}>{ifscCode || 'XXXX0000000'}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.bankCardSub}>STATUS</Text>
                <Text style={[styles.bankCardSubData, { color: status === 'Verified' ? '#2CA01C' : status === 'Rejected' ? '#EF4444' : '#FBBF24' }]}>
                  {status}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {fetching ? (
          <Text style={{ textAlign: 'center', marginTop: 20 }}>Loading details...</Text>
        ) : (
          <>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 10 }}>
              <Text style={styles.sectionHeading}>Bank Details</Text>
              {!isEditing && (
                <TouchableOpacity onPress={() => setIsEditing(true)}>
                  <Text style={{ color: COLORS.primary, fontWeight: '700', fontSize: 13 }}>✏️ Edit Bank Details</Text>
                </TouchableOpacity>
              )}
            </View>

            {isEditing && (
              <View style={{ backgroundColor: '#FEF3C7', padding: 12, borderRadius: 10, marginBottom: 12, borderWidth: 1, borderColor: '#F59E0B' }}>
                <Text style={{ color: '#92400E', fontSize: 12, fontWeight: '600' }}>
                  ℹ️ Note: Saving changes will update your registered account for Razorpay X payouts.
                </Text>
              </View>
            )}

            {status === 'Rejected' && rejectionReason ? (
              <View style={{ backgroundColor: '#FEF2F2', padding: 12, borderRadius: 10, marginBottom: 12, borderWidth: 1, borderColor: '#FECACA' }}>
                <Text style={{ color: '#991B1B', fontSize: 12, fontWeight: '700', marginBottom: 2 }}>Rejection reason</Text>
                <Text style={{ color: '#991B1B', fontSize: 12, fontWeight: '600' }}>{rejectionReason}</Text>
              </View>
            ) : null}

            <Card style={styles.formCard}>
              <Input
                label="Account Holder Name"
                placeholder="As per bank records"
                value={accountHolderName}
                onChangeText={setAccountHolderName}
                editable={isEditable}
              />
              <Input
                label="Bank Name"
                placeholder="e.g. State Bank of India" 
                value={bankName} 
                onChangeText={setBankName} 
                editable={isEditable}
              />
              <Input 
                label="Account Number" 
                placeholder="Enter account number" 
                value={accountNumber} 
                onChangeText={setAccountNumber} 
                keyboardType="number-pad" 
                editable={isEditable}
              />
              <Input 
                label="IFSC Code" 
                placeholder="e.g. SBIN0001234" 
                value={ifscCode} 
                onChangeText={setIfscCode} 
                editable={isEditable}
              />
            </Card>

            <Text style={styles.sectionHeading}>UPI Settings (Instant Payouts)</Text>
            <Card style={styles.formCard}>
              <View style={styles.upiRow}>
                <WalletIcon color={COLORS.primary} size={24} />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Input 
                    label="UPI ID (VPA)" 
                    placeholder="name@upi" 
                    value={upiId} 
                    onChangeText={setUpiId} 
                    editable={isEditable}
                  />
                </View>
              </View>
              <Text style={styles.upiHelperText}>
                Optional. If provided, convenience bonuses can be settled instantly via UPI.
              </Text>
            </Card>

            {isEditable && (
              <Button 
                title={loading ? "Saving..." : "Save & Verify Bank Details"} 
                onPress={handleSave} 
                variant="primary" 
                size="lg" 
                loading={loading}
                style={{ marginTop: 10 }}
              />
            )}

            <Card style={styles.infoBanner}>
              <ShieldIcon color={COLORS.textSecondary} size={20} />
              <Text style={styles.infoBannerText}>
                Needs2U uses 256-bit encryption. Your bank details are strictly used for your daily payouts and are never shared.
              </Text>
            </Card>
          </>
        )}
      </ScrollView>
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
  bankCard: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 8,
  },
  bankCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  bankCardSub: {
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.6)',
    letterSpacing: 1,
    marginBottom: 4,
  },
  bankCardTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.textOnPrimary,
    textTransform: 'uppercase',
  },
  bankCardBody: {
    marginTop: 10,
  },
  bankCardData: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.textOnPrimary,
    letterSpacing: 2,
    marginBottom: 16,
  },
  bankCardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  bankCardSubData: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textOnPrimary,
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 8,
    marginLeft: 4,
  },
  formCard: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 20,
  },
  upiRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  upiHelperText: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: -4,
    marginLeft: 36,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#FAFAFA',
    borderRadius: 12,
    marginTop: 20,
    borderWidth: 0,
  },
  infoBannerText: {
    flex: 1,
    fontSize: 11,
    color: COLORS.textSecondary,
    marginLeft: 10,
    lineHeight: 16,
  }
});
