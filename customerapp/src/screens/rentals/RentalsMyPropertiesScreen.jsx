import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
  ActivityIndicator,
  FlatList,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useStore } from '../../store/useStore';
import { useFocusEffect } from '@react-navigation/native';
import { getPropertyImage } from './utils/imageUtils';

export default function RentalsMyPropertiesScreen({ navigation }) {
  const { user, properties, loadProperties, updateProperty, deleteProperty, getMyProperties } = useStore();
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'AVAILABLE' | 'RENTED'

  useFocusEffect(
    useCallback(() => {
      loadProperties();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadProperties();
    setRefreshing(false);
  };

  const myProperties = getMyProperties ? getMyProperties() : [];

  const filteredProperties = myProperties.filter((item) => {
    if (statusFilter === 'AVAILABLE') return !item.isRented;
    if (statusFilter === 'RENTED') return !!item.isRented;
    return true;
  });

  const totalCount = myProperties.length;
  const availableCount = myProperties.filter((p) => !p.isRented).length;
  const rentedCount = myProperties.filter((p) => p.isRented).length;

  const handleToggleStatus = (item) => {
    const newStatus = !item.isRented;
    const propertyId = item.id || item._id;
    Alert.alert(
      newStatus ? 'Mark as Rented Out?' : 'Mark as Available?',
      newStatus
        ? 'This listing will be marked as rented and will temporarily stop receiving new inquiries.'
        : 'This listing will be marked as available and made live for prospective tenants.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            await updateProperty(propertyId, { isRented: newStatus });
          },
        },
      ]
    );
  };

  const handleDelete = (item) => {
    const propertyId = item.id || item._id;
    Alert.alert(
      'Delete Listing',
      `Are you sure you want to delete "${item.title}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteProperty(propertyId);
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-slate-50">
      {/* Header */}
      <View className="bg-white px-5 pt-3 pb-4 border-b border-slate-100 flex-row items-center justify-between">
        <View className="flex-row items-center">
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#f3f4f6', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={20} color="#111827" />
          </TouchableOpacity>
          <View>
            <Text className="text-xl font-black text-slate-900">My Properties</Text>
            <Text className="text-xs text-slate-500 font-medium">{totalCount} Listed {totalCount === 1 ? 'Property' : 'Properties'}</Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => navigation.navigate('RentalsPost')}
          className="bg-[#083281] flex-row items-center px-3.5 py-2 rounded-full shadow-sm"
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text className="text-white text-xs font-bold ml-1">Post New</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#083281']} />}
      >
        {/* KPI Strip */}
        <View className="flex-row px-4 pt-4 gap-2.5">
          <View className="flex-1 bg-white p-3.5 rounded-2xl border border-slate-100 shadow-sm">
            <View className="flex-row items-center justify-between mb-1">
              <Text className="text-xs text-slate-500 font-semibold">Total Listings</Text>
              <Ionicons name="business-outline" size={16} color="#083281" />
            </View>
            <Text className="text-xl font-black text-slate-900">{totalCount}</Text>
          </View>

          <View className="flex-1 bg-emerald-50/70 p-3.5 rounded-2xl border border-emerald-100">
            <View className="flex-row items-center justify-between mb-1">
              <Text className="text-xs text-emerald-700 font-semibold">Available</Text>
              <Ionicons name="checkmark-circle-outline" size={16} color="#059669" />
            </View>
            <Text className="text-xl font-black text-emerald-900">{availableCount}</Text>
          </View>

          <View className="flex-1 bg-amber-50/70 p-3.5 rounded-2xl border border-amber-100">
            <View className="flex-row items-center justify-between mb-1">
              <Text className="text-xs text-amber-700 font-semibold">Rented Out</Text>
              <Ionicons name="key-outline" size={16} color="#D97706" />
            </View>
            <Text className="text-xl font-black text-amber-900">{rentedCount}</Text>
          </View>
        </View>

        {/* Filter Pills */}
        <View className="flex-row px-4 pt-3 pb-2 gap-2">
          <TouchableOpacity
            onPress={() => setStatusFilter('ALL')}
            className={`px-3.5 py-1.5 rounded-full border ${statusFilter === 'ALL' ? 'bg-[#083281] border-[#083281]' : 'bg-white border-slate-200'}`}
          >
            <Text className={`text-xs font-bold ${statusFilter === 'ALL' ? 'text-white' : 'text-slate-600'}`}>All ({totalCount})</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setStatusFilter('AVAILABLE')}
            className={`px-3.5 py-1.5 rounded-full border ${statusFilter === 'AVAILABLE' ? 'bg-emerald-600 border-emerald-600' : 'bg-white border-slate-200'}`}
          >
            <Text className={`text-xs font-bold ${statusFilter === 'AVAILABLE' ? 'text-white' : 'text-slate-600'}`}>Active / Live ({availableCount})</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setStatusFilter('RENTED')}
            className={`px-3.5 py-1.5 rounded-full border ${statusFilter === 'RENTED' ? 'bg-amber-600 border-amber-600' : 'bg-white border-slate-200'}`}
          >
            <Text className={`text-xs font-bold ${statusFilter === 'RENTED' ? 'text-white' : 'text-slate-600'}`}>Rented Out ({rentedCount})</Text>
          </TouchableOpacity>
        </View>

        {/* Properties List */}
        <View className="px-4 py-2">
          {filteredProperties.length === 0 ? (
            <View className="bg-white rounded-3xl p-8 items-center justify-center my-6 border border-slate-100 shadow-sm">
              <View className="w-20 h-20 rounded-full bg-blue-50 items-center justify-center mb-4">
                <Ionicons name="home-outline" size={38} color="#083281" />
              </View>
              <Text className="text-lg font-black text-slate-900 text-center mb-1">
                {statusFilter === 'ALL' ? 'No Properties Uploaded Yet' : `No ${statusFilter.toLowerCase()} properties`}
              </Text>
              <Text className="text-xs text-slate-500 text-center px-4 leading-5 mb-6">
                Post your villas, apartments, houses, or commercial spaces to connect with prospective tenants and manage your leads.
              </Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('RentalsPost')}
                className="bg-[#083281] px-6 py-3 rounded-2xl flex-row items-center shadow-sm"
                activeOpacity={0.8}
              >
                <Ionicons name="add-circle" size={20} color="#FFFFFF" />
                <Text className="text-white text-sm font-black ml-2">Post Your Property</Text>
              </TouchableOpacity>
            </View>
          ) : (
            filteredProperties.map((item) => {
              const propertyId = item.id || item._id;
              const isRented = !!item.isRented;
              const displayImage = getPropertyImage(item);

              return (
                <View
                  key={propertyId}
                  className="bg-white rounded-2xl mb-4 border border-slate-100 overflow-hidden shadow-sm"
                >
                  {/* Top Image + Status Badges */}
                  <View className="relative h-44 w-full bg-slate-100">
                    <Image
                      source={{ uri: displayImage }}
                      style={{ width: '100%', height: '100%' }}
                      contentFit="cover"
                      transition={200}
                    />
                    
                    {/* Status Badge */}
                    <View className="absolute top-3 left-3 flex-row gap-1.5">
                      <View className={`px-2.5 py-1 rounded-lg flex-row items-center ${isRented ? 'bg-amber-600' : 'bg-emerald-600'}`}>
                        <View className="w-1.5 h-1.5 rounded-full bg-white mr-1.5" />
                        <Text className="text-[11px] font-black text-white uppercase tracking-wider">
                          {isRented ? 'Rented Out' : 'Live & Active'}
                        </Text>
                      </View>

                      {item.type && (
                        <View className="px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-sm">
                          <Text className="text-[11px] font-bold text-white">{item.type}</Text>
                        </View>
                      )}
                    </View>

                    {/* Price Tag Overlay */}
                    <View className="absolute bottom-3 right-3 bg-white/95 px-3 py-1.5 rounded-xl shadow-sm border border-slate-100">
                      <Text className="text-[10px] text-slate-500 font-semibold">Rent</Text>
                      <Text className="text-base font-black text-[#083281]">
                        ₹{Number(item.price || 0).toLocaleString('en-IN')}<Text className="text-xs font-normal text-slate-500">/mo</Text>
                      </Text>
                    </View>
                  </View>

                  {/* Body Info */}
                  <View className="p-4">
                    <Text className="text-base font-bold text-slate-900 mb-1" numberOfLines={1}>
                      {item.title}
                    </Text>

                    <View className="flex-row items-center mb-3">
                      <Ionicons name="location-outline" size={14} color="#64748B" />
                      <Text className="text-xs text-slate-500 ml-1 flex-1 font-medium" numberOfLines={1}>
                        {item.location || 'Bangalore'}
                      </Text>
                    </View>

                    {/* Specifications Chip Row */}
                    <View className="flex-row items-center flex-wrap gap-2 pt-1 pb-3 border-b border-slate-100">
                      {item.bedrooms ? (
                        <View className="flex-row items-center bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                          <Ionicons name="bed-outline" size={13} color="#475569" />
                          <Text className="text-[11px] font-bold text-slate-700 ml-1.5">{item.bedrooms} BHK</Text>
                        </View>
                      ) : null}

                      {item.bathrooms ? (
                        <View className="flex-row items-center bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                          <MaterialCommunityIcons name="shower" size={13} color="#475569" />
                          <Text className="text-[11px] font-bold text-slate-700 ml-1.5">{item.bathrooms} Bath</Text>
                        </View>
                      ) : null}

                      {item.area ? (
                        <View className="flex-row items-center bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                          <Ionicons name="expand-outline" size={13} color="#475569" />
                          <Text className="text-[11px] font-bold text-slate-700 ml-1.5">{item.area}</Text>
                        </View>
                      ) : null}

                      {item.furnishing ? (
                        <View className="flex-row items-center bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                          <Text className="text-[11px] font-semibold text-slate-600">{item.furnishing}</Text>
                        </View>
                      ) : null}
                    </View>

                    {/* Action Toolbar */}
                    <View className="flex-row items-center justify-between pt-3 gap-2">
                      <TouchableOpacity
                        onPress={() => navigation.navigate('RentalsEditProperty', { property: item })}
                        className="flex-1 bg-slate-100 py-2.5 rounded-xl flex-row items-center justify-center"
                        activeOpacity={0.7}
                      >
                        <Feather name="edit-2" size={14} color="#083281" />
                        <Text className="text-xs font-black text-[#083281] ml-1.5">Edit</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => navigation.navigate('RentalsPropertyDetail', { id: propertyId })}
                        className="flex-1 bg-blue-50 py-2.5 rounded-xl flex-row items-center justify-center border border-blue-100"
                        activeOpacity={0.7}
                      >
                        <Ionicons name="eye-outline" size={15} color="#083281" />
                        <Text className="text-xs font-black text-[#083281] ml-1.5">Preview</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => handleToggleStatus(item)}
                        className={`px-3 py-2.5 rounded-xl flex-row items-center justify-center border ${isRented ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'}`}
                        activeOpacity={0.7}
                      >
                        <Ionicons name={isRented ? 'checkmark-circle' : 'key'} size={15} color={isRented ? '#059669' : '#D97706'} />
                        <Text className={`text-xs font-black ml-1 ${isRented ? 'text-emerald-800' : 'text-amber-800'}`}>
                          {isRented ? 'Mark Live' : 'Rented'}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => handleDelete(item)}
                        className="w-10 h-10 bg-red-50 rounded-xl items-center justify-center border border-red-100"
                        activeOpacity={0.7}
                      >
                        <Ionicons name="trash-outline" size={16} color="#DC2626" />
                      </TouchableOpacity>
                    </View>

                    {/* Quick Inquiries Shortcut */}
                    <TouchableOpacity
                      onPress={() => navigation.navigate('RentalsChats')}
                      className="mt-3 bg-slate-50 p-2.5 rounded-xl flex-row items-center justify-between border border-slate-100"
                      activeOpacity={0.7}
                    >
                      <View className="flex-row items-center">
                        <Ionicons name="chatbubbles-outline" size={16} color="#083281" />
                        <Text className="text-xs font-bold text-slate-700 ml-2">Property Leads & Inquiries</Text>
                      </View>
                      <View className="flex-row items-center">
                        <Text className="text-xs font-semibold text-slate-400 mr-1">View chats</Text>
                        <Ionicons name="chevron-forward" size={14} color="#94A3B8" />
                      </View>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
