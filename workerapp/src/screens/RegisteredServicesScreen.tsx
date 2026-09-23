import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, RefreshControl, ActivityIndicator, Platform } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { COLORS } from '../theme/colors';
import { Card, Button } from '../components/UI';
import { ChevronLeftIcon, WrenchIcon, SearchIcon, MicIcon, XCircleIcon, ZapIcon, SnowflakeIcon, HammerIcon, BrushIcon, UserIcon, CheckIcon } from '../components/CustomIcons';
import { VoiceSearchModal } from '../components/VoiceSearchModal';
import { useWorkerStore } from '../store/workerStore';
import { useShallow } from 'zustand/react/shallow';
import { getCategories, getSubcategories, updateWorkerProfile } from '../lib/api';
import { useTranslation } from '../constants/translations';
import { useDynamicTexts } from '../lib/useDynamicTranslation';
import { useResponsive } from '../lib/useResponsive';

const mapDatabaseIdsToUiIds = (ids: string[]): string[] => {
  const result = new Set<string>(ids);
  if (ids.includes('babysitter')) result.add('apt-babysitter');
  if (ids.includes('adult_care')) result.add('apt-adult-care');
  if (ids.includes('car_cleaning')) result.add('apt-car-wash');
  if (ids.includes('pest_control_house')) result.add('apt-pest-control');
  if (ids.includes('sweeping_mopping')) result.add('apt-housekeeping');
  if (ids.includes('electrician')) result.add('apt-electrician');
  if (ids.includes('plumber')) result.add('apt-plumbing');
  if (ids.includes('ac-cooling')) result.add('apt-ac');
  if (ids.includes('laundry')) result.add('apt-laundry');
  if (ids.includes('security_guard')) result.add('apt-security');
  if (ids.includes('lift_maintenance')) result.add('apt-lift');
  if (ids.includes('utensils')) {
    result.add('maid');
    result.add('apt-maid');
  }
  return Array.from(result);
};

// Reverse of mapDatabaseIdsToUiIds — same table used by EditProfileScreen's
// "My Services & Specialties" section, so a selection made there or here
// resolves to the same backend subcategory ids either way.
const SUBCAT_MAPPING: Record<string, string> = {
  'apt-babysitter': 'babysitter',
  'apt-adult-care': 'adult_care',
  'apt-car-wash': 'car_cleaning',
  'apt-pest-control': 'pest_control_house',
  'apt-housekeeping': 'sweeping_mopping',
  'apt-maid': 'maid',
  'maid': 'utensils',
  'pest_control_house': 'utensils',
  'pest_control_skilled': 'electrician',
  'pest_control_daily': 'construction_labor',
  'lift_maintenance': 'electrician',
  'apt-electrician': 'electrician',
  'apt-plumbing': 'plumber',
  'apt-ac': 'ac-cooling',
  'apt-laundry': 'laundry',
  'apt-security': 'security_guard',
  'apt-lift': 'lift_maintenance'
};

const mapUiIdsToDatabaseIds = (ids: string[]): string[] => {
  const result = new Set<string>();
  ids.forEach(id => {
    let mapped = id;
    while (SUBCAT_MAPPING[mapped]) {
      mapped = SUBCAT_MAPPING[mapped];
    }
    result.add(mapped);
  });
  return Array.from(result);
};

interface RegisteredServicesScreenProps {
  onBack: () => void;
}

export const RegisteredServicesScreen: React.FC<RegisteredServicesScreenProps> = ({ onBack }) => {
  const { isTablet, layout } = useResponsive();
  const centerOnTablet = isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' as const } : undefined;
  const { worker, refreshWorker } = useWorkerStore(
    useShallow((state) => ({
      worker: state.worker,
      refreshWorker: state.refreshWorker,
    }))
  );
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState('');
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);

  // "My Services & Specialties" editable picker — same pattern as
  // EditProfileScreen, so a worker can add/remove services directly from
  // this screen instead of only through the (non-functional) request flow.
  const [selectedSubIds, setSelectedSubIds] = useState<string[]>([]);
  const [selectedCatTab, setSelectedCatTab] = useState<string>('');
  const [savingServices, setSavingServices] = useState(false);

  // Catalog state
  const [allCategories, setAllCategories] = useState<any[]>([]);
  const [allSubcategories, setAllSubcategories] = useState<any[]>([]);

  useEffect(() => {
    const loadCatalog = async () => {
      try {
        const [cats, subs] = await Promise.all([
          getCategories(),
          getSubcategories()
        ]);
        if (cats) {
          // Matches OnboardingScreen.tsx Step 2's exact exclusion — B2B, Rentals,
          // and Apartment & Community are temporarily hidden from registration,
          // so the profile's editable services picker shouldn't let a worker
          // add them here either (this used to still show Apartment & Community
          // as a full selectable tab, including synthetic subcategories below).
          const filteredCats = cats.filter((cat: any) => cat.id !== 'b2b' && !cat.id.startsWith('b2b-') && cat.id !== 'rentals' && cat.id !== 'apartment-community');
          setAllCategories(filteredCats);
          if (filteredCats.length > 0) {
            setSelectedCatTab(filteredCats[0].id || filteredCats[0]._id);
          }
        }
        if (subs) {
          const subList = subs || [];
          if (!subList.some((s: any) => s.id === 'pest_control_house' || s._id === 'pest_control_house')) {
            subList.push({
              id: 'pest_control_house',
              _id: 'pest_control_house',
              categoryId: 'house-workers',
              name: 'Pest Control',
              description: 'Professional termite, bedbug, and general pest control services.',
              price: 999
            });
          }
          if (!subList.some((s: any) => s.id === 'pest_control_skilled' || s._id === 'pest_control_skilled')) {
            subList.push({
              id: 'pest_control_skilled',
              _id: 'pest_control_skilled',
              categoryId: 'skilled-professionals',
              name: 'Pest Control',
              description: 'Advanced commercial and residential chemical pest treatment.',
              price: 1499
            });
          }
          if (!subList.some((s: any) => s.id === 'pest_control_daily' || s._id === 'pest_control_daily')) {
            subList.push({
              id: 'pest_control_daily',
              _id: 'pest_control_daily',
              categoryId: 'daily-workers',
              name: 'Pest Control',
              description: 'Professional general pest control and pest spraying helper.',
              price: 799
            });
          }
          if (!subList.some((s: any) => s.id === 'lift_maintenance' || s._id === 'lift_maintenance')) {
            subList.push({
              id: 'lift_maintenance',
              _id: 'lift_maintenance',
              categoryId: 'skilled-professionals',
              name: 'Lift Maintenance',
              description: 'Elevator diagnostics, routine servicing, and safety checks.',
              price: 2499
            });
          }
          
          let processedSubs = subList.map((item: any) => {
            let copy = { ...item, id: item.id || item._id };
            if (copy.id === 'apt-car-wash') {
              copy.name = 'Car Cleaning';
            } else if (copy.id === 'apt-housekeeping') {
              copy.name = 'Sweeping & Mopping';
            }
            return copy;
          }).filter((s: any) => s.id !== 'apt-care');

          if (!processedSubs.some((s: any) => s.id === 'apt-babysitter')) {
            processedSubs.push({
              id: 'apt-babysitter',
              _id: 'apt-babysitter',
              categoryId: 'apartment-community',
              name: 'Babysitter',
              description: 'Professional babysitting and childcare assistance in community.',
              price: 999
            });
          }
          if (!processedSubs.some((s: any) => s.id === 'apt-adult-care')) {
            processedSubs.push({
              id: 'apt-adult-care',
              _id: 'apt-adult-care',
              categoryId: 'apartment-community',
              name: 'Adult Care',
              description: 'Dedicated senior citizen care and adult companion support.',
              price: 1199
            });
          }
          if (!processedSubs.some((s: any) => s.id === 'maid')) {
            processedSubs.push({
              id: 'maid',
              _id: 'maid',
              categoryId: 'house-workers',
              name: 'Maid Service',
              description: 'Regular daily cleaning, sweeping, mopping, and utensils cleaning.',
              price: 499
            });
          }

          // The backend can independently return more than one live row for the
          // same subcategory name within a category (e.g. a migration that added
          // a new id for a subcategory that already existed under a different
          // id, or one of the fallback pushes above duplicating a real row) —
          // collapse those before they show up as duplicate list entries.
          const seenSubKeys = new Set<string>();
          processedSubs = processedSubs.filter((s: any) => {
            const key = `${s.categoryId}_${s.name}`;
            if (seenSubKeys.has(key)) return false;
            seenSubKeys.add(key);
            return true;
          });

          setAllSubcategories(processedSubs);
        }
      } catch (err) {
        console.warn("Failed to load categories/subcategories:", err);
      }
    };
    loadCatalog();
  }, []);

  const registeredSubcategoryIds = mapDatabaseIdsToUiIds(
    (worker?.subcategories || []).map((s: any) => s.id || s._id).filter(Boolean)
  );

  useEffect(() => {
    if (worker) {
      setSelectedSubIds(registeredSubcategoryIds);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [worker]);

  const toggleSubcategory = (subId: string) => {
    setSelectedSubIds(prev =>
      prev.includes(subId) ? prev.filter(id => id !== subId) : [...prev, subId]
    );
  };

  const getSubcatIcon = (iconName: string, isSelected: boolean) => {
    const color = isSelected ? COLORS.primaryDark : COLORS.textSecondary;
    switch (iconName?.toLowerCase()) {
      case 'wrench': case 'droplet': return <WrenchIcon color={color} size={20} />;
      case 'zap': return <ZapIcon color={color} size={20} />;
      case 'snowflake': case 'wind': return <SnowflakeIcon color={color} size={20} />;
      case 'hammer': return <HammerIcon color={color} size={20} />;
      case 'brush': case 'sparkles': return <BrushIcon color={color} size={20} />;
      default: return <UserIcon color={color} size={20} />;
    }
  };

  const handleSaveServices = async () => {
    if (!worker?._id) return;
    setSavingServices(true);
    try {
      await updateWorkerProfile(worker._id, {
        subcategories: mapUiIdsToDatabaseIds(selectedSubIds)
      });
      await refreshWorker();
      Alert.alert(t('regservices_saved_title'), t('regservices_saved_body'));
    } catch (err) {
      console.error('Failed to update services:', err);
      Alert.alert(t('error'), t('regservices_save_error'));
    } finally {
      setSavingServices(false);
    }
  };

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshWorker();
    setRefreshing(false);
  }, [refreshWorker]);

  // Category titles and subcategory names/descriptions come straight from
  // the admin-managed catalog — translate them on demand since they have
  // no static translation key (see useDynamicTranslation.ts).
  const translatedCatTitles = useDynamicTexts(allCategories.map((c) => c.title));
  const translatedSubNames = useDynamicTexts(allSubcategories.map((s) => s.name));
  const translatedSubDescs = useDynamicTexts(allSubcategories.map((s) => s.description));
  const catTitleMap: Record<string, string> = {};
  allCategories.forEach((c, i) => { catTitleMap[c.id || c._id] = translatedCatTitles[i]; });
  const subNameMap: Record<string, string> = {};
  const subDescMap: Record<string, string> = {};
  allSubcategories.forEach((s, i) => {
    const id = s.id || s._id;
    subNameMap[id] = translatedSubNames[i];
    subDescMap[id] = translatedSubDescs[i];
  });

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, centerOnTablet]}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <ChevronLeftIcon color={COLORS.textPrimary} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('regservices_title')}</Text>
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

        <View style={styles.heroSection}>
          <View style={styles.heroIconCircle}>
            <WrenchIcon color={COLORS.primary} size={32} />
          </View>
          <Text style={styles.heroTitle}>{t('regservices_hero_title')}</Text>
          <Text style={styles.heroSub}>
            {t('regservices_hero_sub')}
          </Text>
        </View>

        {/* Search Bar with Mic */}
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 24, borderWidth: 1.5, borderColor: '#e2e8f0', paddingHorizontal: 14, height: 46, marginBottom: 16 }}>
          <SearchIcon color={COLORS.textMuted} size={18} />
          <TextInput
            style={{ flex: 1, fontSize: 13, fontWeight: '600', color: COLORS.textPrimary, marginLeft: 10 }}
            placeholder={t('regservices_search_placeholder')}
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
          placeholderHint={t('regservices_voice_hint')}
        />

        {/* My Services & Specialties — same editable tabs + checkbox picker
            as EditProfileScreen, so services can be added/removed directly
            here instead of only through a request that never actually
            reached anyone. */}
        <Text style={styles.sectionHeading}>{t('editprofile_services_section')}</Text>
        {allCategories.length === 0 ? (
          <ActivityIndicator color={COLORS.primary} size="small" style={{ marginVertical: 20 }} />
        ) : (
          <View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.tabsContainer}
              contentContainerStyle={styles.tabsContentContainer}
            >
              {allCategories.map((cat) => {
                const catId = cat.id || cat._id;
                const isSelected = selectedCatTab === catId;
                return (
                  <TouchableOpacity
                    key={catId}
                    style={[styles.tabButton, isSelected ? styles.tabButtonActive : null]}
                    onPress={() => setSelectedCatTab(catId)}
                  >
                    <Text style={[styles.tabButtonText, isSelected ? styles.tabButtonTextActive : null]}>
                      {catTitleMap[catId] || cat.title}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {(() => {
              const activeCat = allCategories.find(cat => (cat.id || cat._id) === selectedCatTab);
              if (!activeCat) return null;

              const q = searchQuery.trim().toLowerCase();
              const categorySubcats = allSubcategories
                .filter(sub => sub.categoryId === activeCat.id || sub.categoryId === activeCat._id)
                .filter(sub => !q || (sub.name || '').toLowerCase().includes(q));
              if (categorySubcats.length === 0) {
                return (
                  <Text style={styles.noServicesText}>
                    {q ? t('regservices_no_match') : t('regservices_no_services')}
                  </Text>
                );
              }

              return (
                <View style={{ marginTop: 8 }}>
                  <Card style={styles.formCard}>
                    {categorySubcats.map((sub) => {
                      const subId = sub.id || sub._id;
                      const isSelected = selectedSubIds.includes(subId);
                      return (
                        <TouchableOpacity
                          key={subId}
                          style={[styles.checkboxRow, isSelected ? styles.checkboxRowActive : null]}
                          onPress={() => toggleSubcategory(subId)}
                        >
                          <View style={styles.checkboxLeft}>
                            <View style={styles.iconContainer}>
                              {getSubcatIcon(sub.icon || activeCat.icon, isSelected)}
                            </View>
                            <View style={{ flex: 1, paddingRight: 8 }}>
                              <Text style={[styles.categoryLabel, isSelected ? styles.categoryLabelActive : null]}>
                                {subNameMap[subId] || sub.name}
                              </Text>
                              <Text style={styles.subcategoryDesc} numberOfLines={1}>
                                {subDescMap[subId] || sub.description}
                              </Text>
                            </View>
                          </View>
                          <View style={[styles.checkbox, isSelected ? styles.checkboxActive : null]}>
                            {isSelected && <CheckIcon color="#fff" size={12} strokeWidth={3} />}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </Card>
                </View>
              );
            })()}
          </View>
        )}

        <Button
          title={savingServices ? t('regservices_saving') : t('regservices_save')}
          onPress={handleSaveServices}
          variant="primary"
          size="lg"
          loading={savingServices}
          style={{ marginTop: 20 }}
        />

      </KeyboardAwareScrollView>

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

  // My Services & Specialties (editable picker)
  sectionHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 8,
    marginLeft: 4,
    marginTop: 10,
  },
  formCard: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 20,
  },
  tabsContainer: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  tabsContentContainer: {
    paddingHorizontal: 4,
    gap: 8,
  },
  tabButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabButtonActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  tabButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  tabButtonTextActive: {
    color: '#FFFFFF',
  },
  checkboxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
    backgroundColor: '#FAFAFA',
  },
  checkboxRowActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  checkboxLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    shadowColor: COLORS.textPrimary,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
  },
  categoryLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  categoryLabelActive: {
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  subcategoryDesc: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
  },
  checkboxActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },
  noServicesText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginVertical: 10,
  },
});
