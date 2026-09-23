import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { COLORS } from '../theme/colors';
import { Card, Input, Button, Badge } from '../components/UI';
import {
  WalletIcon,
  ShieldIcon,
  CheckCircleIcon,
  CheckIcon,
  XCircleIcon,
  FileTextIcon
} from '../components/CustomIcons';
import { useWorkerStore } from '../store/workerStore';
import { useShallow } from 'zustand/react/shallow';
import {
  getWorkerKyc,
  getLoanApplication,
  submitLoanApplication,
  getInsuranceApplication,
  submitInsuranceApplication
} from '../lib/api';
import { useResponsive } from '../lib/useResponsive';
import {
  LOAN_INSURANCE_POLICY_TITLE,
  LOAN_INSURANCE_POLICY_EFFECTIVE_DATE,
  LOAN_INSURANCE_POLICY_SECTIONS
} from '../constants/loanInsurancePolicy';

interface LoanInsuranceScreenProps {
  onBack: () => void;
  initialTab?: 'loan' | 'insurance';
}

const LOAN_TYPES = ['Personal', 'Vehicle', 'Business', 'Home', 'Education'];
const INSURANCE_TYPES = ['Personal Accident / Health', 'Vehicle'];

// A worker becomes an "Eligible Partner" (mandatory forms) 6 months after
// their KYC was first verified — see Section 2 of the policy. Suspension
// periods not counting toward tenure (per the policy text) isn't tracked
// here; this uses continuous wall-clock time since verifiedAt, which covers
// the common case.
const MANDATORY_TENURE_MONTHS = 6;
const MS_PER_MONTH = 1000 * 60 * 60 * 24 * 30.44;

export const LoanInsuranceScreen: React.FC<LoanInsuranceScreenProps> = ({ onBack, initialTab = 'loan' }) => {
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const { worker } = useWorkerStore(useShallow((state) => ({ worker: state.worker })));

  const [activeTab, setActiveTab] = useState<'loan' | 'insurance'>(initialTab);
  const [fetching, setFetching] = useState(true);
  const [kycVerifiedAt, setKycVerifiedAt] = useState<string | null>(null);
  const [loanApp, setLoanApp] = useState<any>(null);
  const [insuranceApp, setInsuranceApp] = useState<any>(null);
  const [policyModalVisible, setPolicyModalVisible] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Loan form state
  const [loanType, setLoanType] = useState(LOAN_TYPES[0]);
  const [desiredAmount, setDesiredAmount] = useState('');
  const [tenurePreferenceMonths, setTenurePreferenceMonths] = useState('');
  const [monthlyIncome, setMonthlyIncome] = useState('');
  const [existingLoansEmi, setExistingLoansEmi] = useState('');
  const [bankAccountHolderName, setBankAccountHolderName] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');

  // Insurance form state
  const [insuranceType, setInsuranceType] = useState(INSURANCE_TYPES[0]);
  const [nomineeName, setNomineeName] = useState('');
  const [nomineeRelation, setNomineeRelation] = useState('');
  const [nomineePhone, setNomineePhone] = useState('');
  const [declarationNotes, setDeclarationNotes] = useState('');

  useEffect(() => {
    if (!worker?._id) { setFetching(false); return; }
    setFetching(true);
    Promise.all([
      getWorkerKyc(worker._id).catch(() => null),
      getLoanApplication(worker._id).catch(() => null),
      getInsuranceApplication(worker._id).catch(() => null),
    ]).then(([kyc, loan, insurance]) => {
      setKycVerifiedAt(kyc?.verifiedAt || null);
      setLoanApp(loan || null);
      setInsuranceApp(insurance || null);
    }).finally(() => setFetching(false));
  }, [worker?._id]);

  const tenureMonths = useMemo(() => {
    if (!kycVerifiedAt) return 0;
    return Math.floor((Date.now() - new Date(kycVerifiedAt).getTime()) / MS_PER_MONTH);
  }, [kycVerifiedAt]);

  const isMandatory = tenureMonths >= MANDATORY_TENURE_MONTHS;

  const handleSubmitLoan = async () => {
    if (!worker?._id) return;
    if (!desiredAmount.trim() || isNaN(Number(desiredAmount))) {
      Alert.alert('Missing details', 'Please enter the loan amount you need.');
      return;
    }
    if (!agreed) {
      Alert.alert('Privacy Policy & Terms', 'Please read and agree to the Privacy Policy & Terms and Conditions above before submitting.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await submitLoanApplication(worker._id, {
        loanType,
        desiredAmount: Number(desiredAmount),
        tenurePreferenceMonths: tenurePreferenceMonths ? Number(tenurePreferenceMonths) : undefined,
        monthlyIncome: monthlyIncome ? Number(monthlyIncome) : undefined,
        existingLoansEmi: existingLoansEmi ? Number(existingLoansEmi) : undefined,
        bankAccountHolderName: bankAccountHolderName || undefined,
        bankName: bankName || undefined,
        accountNumber: accountNumber || undefined,
        ifscCode: ifscCode || undefined,
      });
      setLoanApp(created);
      Alert.alert('Submitted', 'Your loan application has been submitted. Needs2U will share it as a lead with our lending partners.');
    } catch (err) {
      Alert.alert('Error', 'Failed to submit your loan application. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitInsurance = async () => {
    if (!worker?._id) return;
    if (!agreed) {
      Alert.alert('Privacy Policy & Terms', 'Please read and agree to the Privacy Policy & Terms and Conditions above before submitting.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await submitInsuranceApplication(worker._id, {
        insuranceType,
        nomineeName: nomineeName || undefined,
        nomineeRelation: nomineeRelation || undefined,
        nomineePhone: nomineePhone || undefined,
        declarationNotes: declarationNotes || undefined,
      });
      setInsuranceApp(created);
      Alert.alert('Submitted', 'Your insurance interest has been registered. No charges apply yet — Needs2U will notify you in-app once an insurance partner is onboarded.');
    } catch (err) {
      Alert.alert('Error', 'Failed to submit your insurance application. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderStatusCard = (app: any, icon: React.ReactNode, kind: 'loan' | 'insurance') => (
    <Card style={styles.statusCard}>
      <View style={styles.statusIconCircle}>{icon}</View>
      <Text style={styles.statusTitle}>
        {kind === 'loan' ? 'Loan Application Submitted' : 'Insurance Interest Registered'}
      </Text>
      <Badge label={app.status || 'Submitted'} type="success" style={{ marginTop: 6 }} />
      <View style={styles.statusDetailsBox}>
        {kind === 'loan' ? (
          <>
            <View style={styles.statusRow}><Text style={styles.statusLabel}>Loan Type</Text><Text style={styles.statusValue}>{app.loanType}</Text></View>
            <View style={styles.statusRow}><Text style={styles.statusLabel}>Amount Requested</Text><Text style={styles.statusValue}>₹{Number(app.desiredAmount).toLocaleString('en-IN')}</Text></View>
          </>
        ) : (
          <>
            <View style={styles.statusRow}><Text style={styles.statusLabel}>Insurance Type</Text><Text style={styles.statusValue}>{app.insuranceType}</Text></View>
            <Text style={styles.statusNote}>No premium is being charged yet — this is only your registered interest. You'll be notified in-app before any per-booking deduction begins.</Text>
          </>
        )}
        <View style={styles.statusRow}><Text style={styles.statusLabel}>Submitted On</Text><Text style={styles.statusValue}>{new Date(app.createdAt).toLocaleDateString()}</Text></View>
      </View>
      <TouchableOpacity onPress={() => setPolicyModalVisible(true)} style={styles.policyLinkBtn}>
        <FileTextIcon color={COLORS.primary} size={14} />
        <Text style={styles.policyLinkText}>View Privacy Policy & Terms</Text>
      </TouchableOpacity>
    </Card>
  );

  return (
    <View style={styles.container}>
      <View style={[styles.header, centerOnTablet]}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Text style={{ fontSize: 24, color: COLORS.textPrimary }}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Loans & Insurance</Text>
        <View style={styles.backBtn} />
      </View>

      <View style={[styles.tabHeader, centerOnTablet]}>
        {[
          { id: 'loan' as const, label: 'Loan' },
          { id: 'insurance' as const, label: 'Insurance' }
        ].map(tab => (
          <TouchableOpacity
            key={tab.id}
            style={[styles.tabBtn, activeTab === tab.id ? styles.tabBtnActive : null]}
            onPress={() => { setActiveTab(tab.id); setAgreed(false); }}
          >
            <Text style={[styles.tabText, activeTab === tab.id ? styles.tabTextActive : null]}>{tab.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {fetching ? (
        <View style={styles.centerFill}>
          <ActivityIndicator color={COLORS.primary} size="large" />
        </View>
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView style={[styles.scroll, centerOnTablet]} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">

            {/* Eligibility banner */}
            <Card style={styles.eligibilityCard} variant="outlined">
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Badge label={isMandatory ? 'Mandatory for you' : 'Optional for now'} type={isMandatory ? 'warning' : 'info'} />
              </View>
              <Text style={styles.eligibilityText}>
                {isMandatory
                  ? `You've been an active, verified Partner for ${tenureMonths}+ months, so filling both the Loan and Insurance forms is required to keep accepting bookings.`
                  : kycVerifiedAt
                    ? `Optional until you reach 6 months of active tenure (currently ${tenureMonths} month${tenureMonths === 1 ? '' : 's'}). You're welcome to apply early if you'd like.`
                    : 'These forms become mandatory 6 months after your KYC is verified. Until then, applying is entirely optional.'}
              </Text>
            </Card>

            {activeTab === 'loan' ? (
              loanApp ? renderStatusCard(loanApp, <WalletIcon color={COLORS.primary} size={26} />, 'loan') : (
                <Card style={styles.formCard}>
                  <View style={styles.formHeaderRow}>
                    <View style={styles.formIconCircle}><WalletIcon color={COLORS.primary} size={22} /></View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={styles.formTitle}>Loan Application</Text>
                      <Text style={styles.formSub}>Needs2U shares this as a lead with partner banks/NBFCs — we don't lend directly.</Text>
                    </View>
                  </View>

                  <Text style={styles.fieldLabel}>Loan Type</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 6 }}>
                    {LOAN_TYPES.map(type => (
                      <TouchableOpacity
                        key={type}
                        onPress={() => setLoanType(type)}
                        style={[styles.chip, loanType === type ? styles.chipActive : null]}
                      >
                        <Text style={[styles.chipText, loanType === type ? styles.chipTextActive : null]}>{type}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  <Input label="Desired Loan Amount (₹)" required placeholder="e.g. 50000" value={desiredAmount} onChangeText={setDesiredAmount} keyboardType="numeric" />
                  <Input label="Preferred Tenure (months)" placeholder="e.g. 12" value={tenurePreferenceMonths} onChangeText={setTenurePreferenceMonths} keyboardType="numeric" />
                  <Input label="Monthly Income (₹)" placeholder="e.g. 25000" value={monthlyIncome} onChangeText={setMonthlyIncome} keyboardType="numeric" />
                  <Input label="Existing Loan/EMI Amount (₹)" placeholder="e.g. 0" value={existingLoansEmi} onChangeText={setExistingLoansEmi} keyboardType="numeric" />

                  <Text style={styles.sectionDivider}>Bank Details (for the lender to reach you)</Text>
                  <Input label="Account Holder Name" placeholder="As per bank records" value={bankAccountHolderName} onChangeText={setBankAccountHolderName} />
                  <Input label="Bank Name" placeholder="e.g. State Bank of India" value={bankName} onChangeText={setBankName} />
                  <Input label="Account Number" placeholder="Bank account number" value={accountNumber} onChangeText={setAccountNumber} keyboardType="numeric" />
                  <Input label="IFSC Code" placeholder="e.g. SBIN0001234" value={ifscCode} onChangeText={(t) => setIfscCode(t.toUpperCase())} autoCapitalize="characters" />

                  {renderConsentAndSubmit(handleSubmitLoan)}
                </Card>
              )
            ) : (
              insuranceApp ? renderStatusCard(insuranceApp, <ShieldIcon color={COLORS.primary} size={26} />, 'insurance') : (
                <Card style={styles.formCard}>
                  <View style={styles.formHeaderRow}>
                    <View style={styles.formIconCircle}><ShieldIcon color={COLORS.primary} size={22} /></View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={styles.formTitle}>Insurance Application</Text>
                      <Text style={styles.formSub}>No insurance partner is onboarded yet — this only registers your interest. No charges apply now.</Text>
                    </View>
                  </View>

                  <Text style={styles.fieldLabel}>Insurance Type</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 6 }}>
                    {INSURANCE_TYPES.map(type => (
                      <TouchableOpacity
                        key={type}
                        onPress={() => setInsuranceType(type)}
                        style={[styles.chip, insuranceType === type ? styles.chipActive : null]}
                      >
                        <Text style={[styles.chipText, insuranceType === type ? styles.chipTextActive : null]}>{type}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  <Text style={styles.sectionDivider}>Nominee Details</Text>
                  <Input label="Nominee Name" placeholder="Full name" value={nomineeName} onChangeText={setNomineeName} />
                  <Input label="Relationship" placeholder="e.g. Spouse, Parent" value={nomineeRelation} onChangeText={setNomineeRelation} />
                  <Input label="Nominee Phone" placeholder="10-digit mobile number" value={nomineePhone} onChangeText={setNomineePhone} keyboardType="numeric" />

                  <Input
                    label="Anything else you'd like to declare (optional)"
                    placeholder="e.g. existing health condition, vehicle details"
                    value={declarationNotes}
                    onChangeText={setDeclarationNotes}
                    multiline
                    wrapperStyle={{ height: 80, alignItems: 'flex-start', paddingVertical: 10 }}
                  />

                  {renderConsentAndSubmit(handleSubmitInsurance)}
                </Card>
              )
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      {/* Privacy Policy & T&C Modal */}
      <Modal visible={policyModalVisible} transparent animationType="fade" onRequestClose={() => setPolicyModalVisible(false)}>
        <View style={styles.policyModalOverlay}>
          <View style={styles.policyModalCard}>
            <View style={styles.policyModalHeader}>
              <Text style={styles.policyModalTitle}>{LOAN_INSURANCE_POLICY_TITLE}</Text>
              <TouchableOpacity onPress={() => setPolicyModalVisible(false)}>
                <XCircleIcon color={COLORS.textMuted} size={22} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.policyScroll}>
              <Text style={styles.policyEffectiveDate}>{LOAN_INSURANCE_POLICY_EFFECTIVE_DATE}</Text>
              {LOAN_INSURANCE_POLICY_SECTIONS.map((section, idx) => (
                <View key={idx} style={styles.policySectionBlock}>
                  <Text style={styles.policyHeading}>{section.heading}</Text>
                  <Text style={styles.policyBody}>{section.body}</Text>
                </View>
              ))}
            </ScrollView>
            <Button title="Close" onPress={() => setPolicyModalVisible(false)} style={{ marginTop: 12 }} />
          </View>
        </View>
      </Modal>
    </View>
  );

  function renderConsentAndSubmit(onSubmit: () => void) {
    return (
      <>
        <TouchableOpacity onPress={() => setPolicyModalVisible(true)} style={styles.policyLinkBtn}>
          <FileTextIcon color={COLORS.primary} size={14} />
          <Text style={styles.policyLinkText}>View Privacy Policy & Terms and Conditions</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => setAgreed(!agreed)} style={styles.consentRow} activeOpacity={0.8}>
          <View style={[styles.checkbox, agreed ? styles.checkboxChecked : null]}>
            {agreed && <CheckIcon color="#fff" size={12} />}
          </View>
          <Text style={styles.consentText}>
            I have read and agree to the Privacy Policy & Terms and Conditions above, including that Needs2U acts only as a bridge and is not responsible for the lender's/insurer's own decisions or conduct.
          </Text>
        </TouchableOpacity>

        <Button
          title="Submit Application"
          onPress={onSubmit}
          loading={submitting}
          disabled={submitting}
          style={{ marginTop: 14 }}
        />
      </>
    );
  }
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingTop: 50, paddingBottom: 16,
    backgroundColor: COLORS.surface, borderBottomWidth: 1, borderColor: COLORS.borderLight,
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },

  tabHeader: {
    flexDirection: 'row', backgroundColor: COLORS.surface,
    borderBottomWidth: 1, borderColor: COLORS.borderLight, paddingHorizontal: 4,
  },
  tabBtn: { flex: 1, paddingVertical: 14, alignItems: 'center', borderBottomWidth: 2.5, borderColor: 'transparent' },
  tabBtnActive: { borderColor: COLORS.accent },
  tabText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  tabTextActive: { color: COLORS.accent, fontWeight: '800' },

  centerFill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { flex: 1 },
  scrollContent: { padding: 14, paddingBottom: 48 },

  eligibilityCard: { marginBottom: 4 },
  eligibilityText: { fontSize: 12, color: COLORS.textSecondary, marginTop: 8, lineHeight: 18 },

  formCard: { marginTop: 10 },
  formHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  formIconCircle: {
    width: 44, height: 44, borderRadius: 14, backgroundColor: COLORS.primaryLight,
    alignItems: 'center', justifyContent: 'center',
  },
  formTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  formSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2, lineHeight: 16 },

  fieldLabel: { fontSize: 14, fontWeight: '600', color: COLORS.textPrimary, marginTop: 4, marginBottom: 6 },
  chip: {
    marginRight: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface,
  },
  chipActive: { backgroundColor: COLORS.primaryLight, borderColor: COLORS.primary },
  chipText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.primary },

  sectionDivider: {
    fontSize: 12, fontWeight: '700', color: COLORS.textMuted, textTransform: 'uppercase',
    marginTop: 16, marginBottom: 4, borderTopWidth: 1, borderColor: COLORS.borderLight, paddingTop: 14,
  },

  policyLinkBtn: { flexDirection: 'row', alignItems: 'center', marginTop: 16, alignSelf: 'flex-start' },
  policyLinkText: { color: COLORS.primary, fontWeight: '700', fontSize: 12, marginLeft: 6 },

  consentRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 14 },
  checkbox: {
    width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: COLORS.border,
    alignItems: 'center', justifyContent: 'center', marginRight: 10, marginTop: 1,
  },
  checkboxChecked: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  consentText: { flex: 1, fontSize: 11.5, color: COLORS.textSecondary, lineHeight: 17 },

  // Status card (already submitted)
  statusCard: { marginTop: 10, alignItems: 'center' },
  statusIconCircle: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: COLORS.primaryLight,
    alignItems: 'center', justifyContent: 'center', marginBottom: 10,
  },
  statusTitle: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary, textAlign: 'center' },
  statusDetailsBox: { width: '100%', marginTop: 16, borderTopWidth: 1, borderColor: COLORS.borderLight, paddingTop: 12 },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  statusLabel: { fontSize: 12, color: COLORS.textMuted },
  statusValue: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
  statusNote: { fontSize: 11, color: COLORS.textMuted, lineHeight: 16, marginBottom: 8 },

  // Policy Modal
  policyModalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  policyModalCard: { backgroundColor: '#fff', borderRadius: 20, padding: 20, width: '100%', maxWidth: 480, maxHeight: '85%' },
  policyModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  policyModalTitle: { flex: 1, fontSize: 15, fontWeight: '800', color: COLORS.textPrimary, marginRight: 10, lineHeight: 20 },
  policyScroll: { marginBottom: 4 },
  policyEffectiveDate: { fontSize: 11, fontStyle: 'italic', color: COLORS.textMuted, marginBottom: 14 },
  policySectionBlock: { marginBottom: 16 },
  policyHeading: { fontSize: 13, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 6 },
  policyBody: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 18 },
});
