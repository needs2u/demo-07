import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RootStackScreenProps } from '../navigation/types';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { LucideIcon } from '../components/LucideIcon';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../constants/translations';
import useResponsive from '../lib/useResponsive';

export const WorkerListScreen: React.FC<RootStackScreenProps<'WorkerList'>> = ({ route, navigation }) => {
  // Had zero tablet handling — every section stretched full-bleed edge to
  // edge on a tablet, with a fixed-size avatar and a large empty gap
  // opening up between name/rating and price. Cap and center the whole
  // body on tablets instead of touching this per-element.
  const { isTablet, layout } = useResponsive();
  const { subcategoryId, formRequirements } = route.params;
  const { subcategories, setSelectedWorker, setSelectedSubcategory, loadWorkers, isLoading, cart } = useStore(
    useShallow((state) => ({
      subcategories: state.subcategories,
      setSelectedWorker: state.setSelectedWorker,
      setSelectedSubcategory: state.setSelectedSubcategory,
      loadWorkers: state.loadWorkers,
      isLoading: state.isLoading,
      cart: state.cart,
    }))
  );
  const { t } = useTranslation();

  const currentSubcat = subcategories.find((s) => s.id === subcategoryId);
  const isSkilled = currentSubcat?.categoryId === 'skilled-professionals' || 
                    (currentSubcat?.categoryId === 'apartment-community' && 
                     ['apt-electrician', 'apt-plumbing', 'apt-ac'].includes(currentSubcat.id));
  
  const [workersList, setWorkersList] = useState<any[]>([]);

  React.useEffect(() => {
    loadWorkers(subcategoryId).then(setWorkersList);
  }, [subcategoryId, loadWorkers]);

  // States for filter simulations
  const [selectedFilter, setSelectedFilter] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    const workers = await loadWorkers(subcategoryId);
    setWorkersList(workers);
    setRefreshing(false);
  };

  const handleWorkerPress = (worker: any) => {
    setSelectedWorker(worker);
    navigation.navigate('WorkerDetails', { workerId: worker.id, formRequirements });
  };

  const renderFilterPill = (label: string, id: string) => {
    const isSelected = selectedFilter === id;
    return (
      <TouchableOpacity
        className={`flex-row items-center px-4 py-2 rounded-full border mr-2 transition-all active:scale-95 ${
          isSelected 
            ? 'bg-primary-50 border-[#083281]'
            : 'bg-white border-slate-200'
        }`}
        onPress={() => setSelectedFilter(isSelected ? null : id)}
      >
        <Text className={`text-xs font-bold mr-1.5 ${isSelected ? 'text-[#083281]' : 'text-slate-600'}`}>
          {t(label.toLowerCase()) || label}
        </Text>
        <LucideIcon name="ChevronDown" size={12} color={isSelected ? '#083281' : '#64748b'} />
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <View style={{ flex: 1, width: '100%', maxWidth: isTablet ? layout.maxContentWidth : undefined, alignSelf: 'center' }}>
      {/* Header */}
      <View className="bg-white px-5 py-4 border-b border-slate-100/80 flex-row items-center justify-between">
        <View className="flex-row items-center flex-1">
          <TouchableOpacity 
            className="p-2.5 rounded-full mr-4 active:scale-95 shadow-sm shadow-blue-500/20"
            style={{ backgroundColor: '#1D4ED8' }}
            onPress={() => navigation.goBack()}
          >
            <LucideIcon name="ArrowLeft" size={18} color="#FFFFFF" />
          </TouchableOpacity>
          <Text className="text-slate-800 font-extrabold text-lg flex-1">
            {t(currentSubcat?.id || '') || currentSubcat?.name || t('worker_list')}
          </Text>
        </View>

        <TouchableOpacity 
          onPress={() => navigation.navigate('Cart')}
          className="p-2.5 rounded-full relative active:scale-95 ml-2"
          style={{ backgroundColor: '#1D4ED8' }}
        >
          <LucideIcon name="ShoppingCart" size={18} color="#FFFFFF" />
          {cart.length > 0 && (
            <View className="absolute -top-1 -right-1 bg-[#083281] w-5 h-5 rounded-full items-center justify-center border-2 border-white">
              <Text className="text-white text-[9px] font-bold">{cart.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Requirement Summary Banner */}
      {formRequirements && !isSkilled && (
        <View className="bg-primary-50/30 border-b border-[#083281]/50 px-5 py-3.5 flex-row items-center justify-between">
          <View className="flex-1 pr-3 flex-row flex-wrap items-center">
            {formRequirements.numWorkers !== undefined ? (
              <View className="flex-row flex-wrap items-center">
                <View className="bg-primary-50 border border-[#083281] px-2.5 py-1 rounded-full mr-2 mb-1 flex-row items-center">
                  <LucideIcon name="Users" size={11} color="#083281" className="mr-1" />
                  <Text className="text-[#083281] text-xxs font-bold">
                    {formRequirements.numWorkers} {t('workers') || 'Helpers'}
                  </Text>
                </View>
                <View className="bg-primary-50 border border-[#083281] px-2.5 py-1 rounded-full mr-2 mb-1 flex-row items-center">
                  <LucideIcon name="Timer" size={11} color="#083281" className="mr-1" />
                  <Text className="text-[#083281] text-xxs font-bold">
                    {formRequirements.durationValue} {t(formRequirements.durationType || 'days')}
                  </Text>
                </View>
              </View>
            ) : (
              <View className="flex-row flex-wrap items-center">
                {formRequirements.flatType ? (
                  <View className="bg-primary-50 border border-[#083281] px-2.5 py-1 rounded-full mr-2 mb-1 flex-row items-center">
                    <LucideIcon name="Home" size={11} color="#083281" className="mr-1" />
                    <Text className="text-[#083281] text-xxs font-bold">{t(formRequirements.flatType) || formRequirements.flatType}</Text>
                  </View>
                ) : null}
                <View className="bg-primary-50 border border-[#083281] px-2.5 py-1 rounded-full mr-2 mb-1 flex-row items-center">
                  <LucideIcon name="DoorOpen" size={11} color="#083281" className="mr-1" />
                  <Text className="text-[#083281] text-xxs font-bold">{formRequirements.rooms} {t('rooms')}</Text>
                </View>
                <View className="bg-primary-50 border border-[#083281] px-2.5 py-1 rounded-full mr-2 mb-1 flex-row items-center">
                  <LucideIcon name="ShowerHead" size={11} color="#083281" className="mr-1" />
                  <Text className="text-[#083281] text-xxs font-bold">{formRequirements.bathrooms} {t('bath')}</Text>
                </View>
                <View className="bg-primary-50 border border-[#083281] px-2.5 py-1 rounded-full mr-2 mb-1 flex-row items-center">
                  <LucideIcon name="Users" size={11} color="#083281" className="mr-1" />
                  <Text className="text-[#083281] text-xxs font-bold">{formRequirements.familyMembers} {t('family')}</Text>
                </View>
                <View className="bg-primary-50 border border-[#083281] px-2.5 py-1 rounded-full mb-1 flex-row items-center">
                  <LucideIcon name="Heart" size={11} color="#083281" className="mr-1" />
                  <Text className="text-[#083281] text-xxs font-bold">{t('pets')}: {formRequirements.pets ? (t(formRequirements.pets) || formRequirements.pets) : ''}</Text>
                </View>
              </View>
            )}
          </View>
          <TouchableOpacity 
            onPress={() => navigation.goBack()}
            className="bg-white border border-slate-200/80 px-3.5 py-1.5 rounded-xl shadow-sm active:scale-95"
          >
            <Text className="text-slate-700 text-xxs font-bold">{t('edit') || 'Edit'}</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Filter Horizontal Bar */}
      <View className="bg-white py-3 px-5 border-b border-slate-100 flex-row">
        {renderFilterPill('Sort', 'sort')}
        {renderFilterPill('Price', 'price')}
        {renderFilterPill('Filters', 'filters')}
      </View>

      {/* Broadcast Request Banner */}
      <View className="bg-slate-50 px-5 pt-4 pb-2">
        <TouchableOpacity
          className="bg-[#083281] rounded-[20px] p-4.5 flex-row items-center shadow-md shadow-indigo-100 active:scale-[0.98] active:bg-[#062a5c]"
          style={styles.broadcastCard}
          onPress={() => {
            setSelectedWorker(null);
            if (currentSubcat) setSelectedSubcategory(currentSubcat);
            navigation.navigate('Booking', { workerId: 'broadcast', formRequirements });
          }}
        >
          <View className="bg-white/15 p-2.5 rounded-xl mr-4">
            <LucideIcon name="RadioTower" size={22} color="#ffffff" />
          </View>
          <View className="flex-1">
            <Text className="text-white font-extrabold text-base">Broadcast Request</Text>
            <Text className="text-white/70 font-medium text-xs mt-0.5">Let nearby professionals accept your job</Text>
          </View>
          <View className="bg-white/10 p-1.5 rounded-full">
            <LucideIcon name="ChevronRight" size={16} color="#ffffff" />
          </View>
        </TouchableOpacity>
      </View>

      {/* Workers List */}
      <FlatList
        data={workersList}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        refreshing={refreshing}
        onRefresh={onRefresh}
        ListEmptyComponent={
          <View className="items-center justify-center py-20">
            {isLoading ? (
              <Text className="text-slate-400 font-bold">{t('loading') || 'Loading helpers...'}</Text>
            ) : (
              <View className="items-center">
                <LucideIcon name="Users" size={48} color="#94a3b8" className="mb-4" />
                <Text className="text-slate-400 font-bold">{t('no_helpers_nearby')}</Text>
              </View>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            className="bg-white rounded-[24px] p-4 border border-slate-100 shadow-sm mb-4 flex-row items-center active:scale-[0.98]"
            style={styles.workerCard}
            onPress={() => handleWorkerPress(item)}
          >
            {item.avatar && item.avatar.startsWith('http') ? (
              <Image
                source={{ uri: item.avatar }}
                className="w-16 h-16 rounded-[16px] mr-4 border border-slate-100 bg-slate-100"
                cachePolicy="memory-disk"
              />
            ) : (
              <View className="w-16 h-16 rounded-[16px] mr-4 bg-primary-50 border border-[#083281]/50 items-center justify-center">
                <Text className="text-2xl">{item.avatar || '👨‍🔧'}</Text>
              </View>
            )}

            {/* Worker Short Details */}
            <View className="flex-1 mr-2">
              <Text className="text-slate-800 font-extrabold text-base">
                {item.name}
              </Text>
              
              {/* Rating */}
              <View className="flex-row items-center mt-1">
                <LucideIcon name="Star" size={13} color="#f59e0b" fill="#f59e0b" className="mr-1" />
                <Text className="text-slate-700 text-xs font-bold">{Number(item.rating || 0).toFixed(1)}</Text>
                <Text className="text-slate-400 text-xs font-medium ml-1">({item.reviewsCount} {t('reviews') || 'reviews'})</Text>
              </View>

              {/* Distance */}
              <View className="flex-row items-center mt-2.5">
                <LucideIcon name="MapPin" size={12} color="#64748b" className="mr-1" />
                <Text className="text-slate-500 text-xs font-medium">{item.distance}</Text>
              </View>
            </View>

            {/* Price & Availability Badge */}
            <View className="items-end justify-between h-16">
              <View>
                <Text className="text-[#083281] font-extrabold text-sm text-right">
                  ₹{Number(item.pricePerDay || 0).toFixed(2)}
                </Text>
                <Text className="text-slate-400 text-xxs font-semibold text-right">
                  / {t('day')}
                </Text>
              </View>

              <View className="bg-[#eaf5e8] px-2.5 py-1 rounded-full border border-[#2CA01C]">
                <Text className="text-[#2CA01C] text-xxs font-bold uppercase tracking-wider">
                  {t(item.availability) || item.availability}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        )}
      />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  workerCard: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  broadcastCard: {
    shadowColor: '#083281',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 4,
  }
});

export default WorkerListScreen;

