import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, TextInput, Alert, RefreshControl } from 'react-native';
import { COLORS } from '../theme/colors';
import { Card, Button, Badge } from '../components/UI';
import { ChevronLeftIcon, WrenchIcon, CheckCircleIcon, PlusIcon, SendIcon, SearchIcon, MicIcon, XCircleIcon } from '../components/CustomIcons';
import { VoiceSearchModal } from '../components/VoiceSearchModal';
import { useWorkerStore } from '../store/workerStore';
import { getCategories, getSubcategories } from '../lib/api';

interface RegisteredServicesScreenProps {
  onBack: () => void;
}

export const RegisteredServicesScreen: React.FC<RegisteredServicesScreenProps> = ({ onBack }) => {
  const { worker, refreshWorker } = useWorkerStore();
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [requestText, setRequestText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);

  // Dropdown & Catalog States
  const [allCategories, setAllCategories] = useState<any[]>([]);
  const [allSubcategories, setAllSubcategories] = useState<any[]>([]);
  const [selectedCatId, setSelectedCatId] = useState<string>('');
  const [selectedSubcatId, setSelectedSubcatId] = useState<string>('');
  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
  const [isSubcategoryDropdownOpen, setIsSubcategoryDropdownOpen] = useState(false);

  useEffect(() => {
    const loadCatalog = async () => {
      try {
        const [cats, subs] = await Promise.all([
          getCategories(),
          getSubcategories()
        ]);
        if (cats) setAllCategories(cats);
        if (subs) setAllSubcategories(subs);
      } catch (err) {
        console.warn("Failed to load categories/subcategories:", err);
      }
    };
    loadCatalog();
  }, []);

  const registeredSubcategoryIds = (worker?.subcategories || []).map((s: any) => s.id || s._id).filter(Boolean);
  const remainingSubcategories = allSubcategories.filter(s => !registeredSubcategoryIds.includes(s.id));
  const remainingCategories = allCategories.filter(cat => 
    remainingSubcategories.some(sub => sub.categoryId === cat.id)
  );
  const filteredRemainingSubcategories = remainingSubcategories.filter(
    sub => sub.categoryId === selectedCatId
  );

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshWorker();
    setRefreshing(false);
  }, [refreshWorker]);
  
  // Format services if they exist
  const services = worker?.subcategories || [];

  const handleRequestSubmit = () => {
    if (!requestText.trim()) {
      Alert.alert('Error', 'Please select a service category.');
      return;
    }
    Alert.alert('Success', 'Your request has been sent to the admin team. You will be notified once it is reviewed.');
    setShowRequestModal(false);
    setRequestText('');
    setSelectedCatId('');
    setSelectedSubcatId('');
    setIsCategoryDropdownOpen(false);
    setIsSubcategoryDropdownOpen(false);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <ChevronLeftIcon color={COLORS.textPrimary} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Services</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView 
        style={styles.scroll} 
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
      >
        
        <View style={styles.heroSection}>
          <View style={styles.heroIconCircle}>
            <WrenchIcon color={COLORS.primary} size={32} />
          </View>
          <Text style={styles.heroTitle}>Registered Services</Text>
          <Text style={styles.heroSub}>
            These are the categories you will receive job alerts for. Keep your services updated to get more bookings.
          </Text>
        </View>

        {/* Search Bar with Mic */}
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 24, borderWidth: 1.5, borderColor: '#e2e8f0', paddingHorizontal: 14, height: 46, marginBottom: 16 }}>
          <SearchIcon color={COLORS.textMuted} size={18} />
          <TextInput
            style={{ flex: 1, fontSize: 13, fontWeight: '600', color: COLORS.textPrimary, marginLeft: 10 }}
            placeholder="Search your registered services..."
            placeholderTextColor={COLORS.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 4 }}>
              <XCircleIcon color={COLORS.textMuted} size={18} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={() => setVoiceModalOpen(true)} style={{ padding: 4 }}>
              <MicIcon color={COLORS.primary} size={20} />
            </TouchableOpacity>
          )}
        </View>
        <VoiceSearchModal
          visible={voiceModalOpen}
          onClose={() => setVoiceModalOpen(false)}
          onSpeechResult={(result) => setSearchQuery(result)}
          placeholderHint="Say service name e.g. Cleaning"
        />

        {services.length > 0 ? (
          <View style={styles.servicesList}>
            {services
              .filter((service: any) => {
                if (!searchQuery.trim()) return true;
                const name = typeof service === 'string' ? service : (service?.name || '');
                return name.toLowerCase().includes(searchQuery.toLowerCase().trim());
              })
              .map((service: any, idx: number) => {
              const serviceName = typeof service === 'string' ? service : (service?.name || 'Unknown Service');
              return (
                <Card key={idx} style={styles.serviceCard}>
                  <View style={styles.serviceIconContainer}>
                    <WrenchIcon color={COLORS.primary} size={20} />
                  </View>
                  <View style={styles.serviceDetails}>
                    <Text style={styles.serviceName}>{serviceName.toUpperCase()}</Text>
                    <Text style={styles.serviceStatus}>Active & Approved</Text>
                  </View>
                  <CheckCircleIcon color={COLORS.success} size={24} />
                </Card>
              );
            })}
          </View>
        ) : (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyText}>You haven't registered any services yet.</Text>
          </Card>
        )}

        <Button 
          title="Request New Service Category" 
          variant="outline" 
          size="lg" 
          style={styles.addBtn}
          icon={<PlusIcon color={COLORS.primary} size={20} />}
          onPress={() => setShowRequestModal(true)}
        />

      </ScrollView>

      {/* Request Modal */}
      <Modal visible={showRequestModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalIconCircle}>
              <PlusIcon color={COLORS.primary} size={32} />
            </View>
            <Text style={styles.modalTitle}>Request Category</Text>
            <Text style={styles.modalSub}>Suggest a new service category that you specialize in. Admins will review and add it.</Text>
            
            {/* Category Dropdown */}
            <Text style={styles.dropdownLabel}>Select Category</Text>
            <TouchableOpacity 
              style={styles.dropdownSelector}
              onPress={() => {
                setIsCategoryDropdownOpen(!isCategoryDropdownOpen);
                setIsSubcategoryDropdownOpen(false);
              }}
            >
              <Text style={styles.dropdownSelectorText}>
                {selectedCatId 
                  ? (allCategories.find(c => c.id === selectedCatId)?.title || 'Selected Category') 
                  : 'Choose Category...'}
              </Text>
              <Text style={styles.dropdownSelectorArrow}>{isCategoryDropdownOpen ? '▲' : '▼'}</Text>
            </TouchableOpacity>

            {isCategoryDropdownOpen && (
              <View style={styles.dropdownMenu}>
                <ScrollView nestedScrollEnabled style={{ maxHeight: 150 }}>
                  {remainingCategories.map(cat => (
                    <TouchableOpacity
                      key={cat.id}
                      style={styles.dropdownItem}
                      onPress={() => {
                        setSelectedCatId(cat.id);
                        setSelectedSubcatId(''); // Reset subcategory selection
                        setIsCategoryDropdownOpen(false);
                      }}
                    >
                      <Text style={styles.dropdownItemText}>{cat.title}</Text>
                    </TouchableOpacity>
                  ))}
                  {remainingCategories.length === 0 && (
                    <Text style={styles.dropdownEmptyText}>No remaining categories</Text>
                  )}
                </ScrollView>
              </View>
            )}

            {/* Subcategory Dropdown */}
            <Text style={[styles.dropdownLabel, { marginTop: 12 }]}>Select Service</Text>
            <TouchableOpacity 
              style={[styles.dropdownSelector, !selectedCatId && { opacity: 0.5 }]}
              disabled={!selectedCatId}
              onPress={() => {
                setIsSubcategoryDropdownOpen(!isSubcategoryDropdownOpen);
                setIsCategoryDropdownOpen(false);
              }}
            >
              <Text style={styles.dropdownSelectorText}>
                {selectedSubcatId 
                  ? (allSubcategories.find(s => s.id === selectedSubcatId)?.name || 'Selected Service') 
                  : 'Choose Service...'}
              </Text>
              <Text style={styles.dropdownSelectorArrow}>{isSubcategoryDropdownOpen ? '▲' : '▼'}</Text>
            </TouchableOpacity>

            {isSubcategoryDropdownOpen && selectedCatId && (
              <View style={styles.dropdownMenu}>
                <ScrollView nestedScrollEnabled style={{ maxHeight: 150 }}>
                  {filteredRemainingSubcategories.map(sub => (
                    <TouchableOpacity
                      key={sub.id}
                      style={styles.dropdownItem}
                      onPress={() => {
                        setSelectedSubcatId(sub.id);
                        setIsSubcategoryDropdownOpen(false);
                        // Populate requestText with selected service name
                        setRequestText(sub.name);
                      }}
                    >
                      <Text style={styles.dropdownItemText}>{sub.name}</Text>
                    </TouchableOpacity>
                  ))}
                  {filteredRemainingSubcategories.length === 0 && (
                    <Text style={styles.dropdownEmptyText}>No remaining services</Text>
                  )}
                </ScrollView>
              </View>
            )}

            <View style={{ height: 16 }} />

            <Button 
              title="Submit Request" 
              onPress={handleRequestSubmit} 
              style={{ width: '100%', marginBottom: 12 }} 
            />
            <Button 
              title="Cancel" 
              variant="outline" 
              onPress={() => {
                setShowRequestModal(false);
                setRequestText('');
                setSelectedCatId('');
                setSelectedSubcatId('');
                setIsCategoryDropdownOpen(false);
                setIsSubcategoryDropdownOpen(false);
              }} 
              style={{ width: '100%' }} 
            />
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
    padding: 20,
    paddingBottom: 40,
  },
  heroSection: {
    alignItems: 'center',
    marginBottom: 24,
    marginTop: 10,
  },
  heroIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  heroSub: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 10,
  },
  servicesList: {
    marginBottom: 24,
  },
  serviceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },
  serviceIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  serviceDetails: {
    flex: 1,
  },
  serviceName: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  serviceStatus: {
    fontSize: 12,
    color: COLORS.success,
    fontWeight: '600',
  },
  emptyCard: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: 'transparent',
    elevation: 0,
    shadowOpacity: 0,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.textMuted,
    fontStyle: 'italic',
  },
  addBtn: {
    marginTop: 8,
    flexDirection: 'row',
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
    marginBottom: 16,
    color: COLORS.textPrimary,
  },
  dropdownLabel: {
    alignSelf: 'flex-start',
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  dropdownSelector: {
    width: '100%',
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    backgroundColor: COLORS.background,
    marginBottom: 8,
  },
  dropdownSelectorText: {
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  dropdownSelectorArrow: {
    fontSize: 10,
    color: COLORS.textSecondary,
  },
  dropdownMenu: {
    width: '100%',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    marginBottom: 12,
    overflow: 'hidden',
  },
  dropdownItem: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.borderLight,
  },
  dropdownItemText: {
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  dropdownEmptyText: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    paddingVertical: 12,
  },
});
