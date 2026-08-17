import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import FilterChip from './components/FilterChip';
import PrimaryButton from './components/PrimaryButton';
import { amenitiesList } from './data/mockData';
import * as ImagePicker from 'expo-image-picker';
import apiClient, { uploadImage, resolveImageUrl } from '../../api/client';
import { useStore } from '../../store/useStore';

export default function RentalsEditPropertyScreen({ navigation, route }) {
  const { property: initialProperty, id } = route.params || {};
  const { properties, updateProperty, user } = useStore();

  const property =
    initialProperty ||
    properties.find((p) => (p.id === id || p._id === id)) ||
    {};

  const propertyId = property.id || property._id;

  const [isUpdating, setIsUpdating] = useState(false);

  const [form, setForm] = useState({
    title: property.title || '',
    type: property.type || 'Apartment',
    purpose: property.purpose || 'Rent',
    price: property.price ? String(property.price) : '',
    address: property.location || property.address || '',
    bedrooms: property.bedrooms ? String(property.bedrooms) : '2',
    bathrooms: property.bathrooms ? String(property.bathrooms) : '1',
    sharing: property.sharing || ['1'],
    hostelType: property.hostelType || 'Mens',
    area: property.area ? String(property.area).replace(' sqft', '') : '',
    furnishing: property.furnishing || 'Semi Furnished',
    description: property.description || '',
    isRented: !!property.isRented,
  });

  // Existing photos can be stored as relative paths — resolve to absolute URLs
  // up front so they both display correctly here and are correctly recognized
  // as "already uploaded" (vs. a fresh local picker uri) when saving below.
  const [photos, setPhotos] = useState(
    (property.images || []).map((uri) => resolveImageUrl(uri)).filter(Boolean)
  );
  const [selectedAmenities, setSelectedAmenities] = useState(property.amenities || []);

  const updateForm = (key, value) => setForm({ ...form, [key]: value });

  const pickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
    });
    if (!result.canceled) {
      setPhotos((prev) => [...prev, result.assets[0].uri]);
    }
  };

  const removePhoto = (index) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpdate = async () => {
    if (!form.title || !form.price || !form.address) {
      Alert.alert('Error', 'Please fill all required fields (Title, Price, Address).');
      return;
    }
    setIsUpdating(true);
    try {
      // Upload new local photos if any
      let uploadedUrls = [];
      if (photos.length > 0) {
        uploadedUrls = await Promise.all(
          photos.map(async (uri) => {
            if (uri.startsWith('http')) return uri;
            try {
              return await uploadImage(uri);
            } catch (e) {
              return uri;
            }
          })
        );
      }

      const updatedData = {
        title: form.title,
        location: form.address,
        price: parseFloat(form.price) || 0,
        area: form.area ? `${form.area} sqft` : '1200 sqft',
        furnishing: isPGHostel ? 'Furnished' : form.furnishing,
        bedrooms: parseInt(form.bedrooms) || 1,
        bathrooms: parseInt(form.bathrooms) || 1,
        type: form.type,
        images: uploadedUrls.length > 0 ? uploadedUrls : photos,
        description: form.description,
        amenities: selectedAmenities,
        hostelType: isPGHostel ? form.hostelType : null,
        isRented: form.isRented,
      };

      await updateProperty(propertyId, updatedData);

      Alert.alert('Success', 'Property listing details updated successfully!', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (error) {
      console.error('Error updating property:', error);
      Alert.alert('Error', 'Failed to update property. Please try again.');
    } finally {
      setIsUpdating(false);
    }
  };

  const propertyTypes = ['House', 'Apartment', 'PG/Hostel', 'Villa', 'Commercial Space', 'Coworking', 'Warehouse'];
  const bedroomOptions = ['1', '2', '3', '4', '5+'];
  const bathroomOptions = ['1', '2', '3', '4+'];
  const furnishingOptions = ['Furnished', 'Semi Furnished', 'Unfurnished'];
  const sharingOptions = ['1', '2', '3', '4', '5'];
  const isPGHostel = form.type === 'PG/Hostel';
  const isCommercial = form.type === 'Commercial Space' || form.type === 'Coworking' || form.type === 'Warehouse';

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
            <Text className="text-xl font-black text-slate-900">Edit Property</Text>
            <Text className="text-xs text-slate-500 font-medium">{form.title || 'Update Listing'}</Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={handleUpdate}
          disabled={isUpdating}
          className="bg-[#083281] px-4 py-2 rounded-full shadow-sm"
          activeOpacity={0.8}
        >
          {isUpdating ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text className="text-white text-xs font-black">Save Changes</Text>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 16, paddingBottom: 60 }}
        >
          {/* Status Switch Card */}
          <View className="bg-white p-4 rounded-2xl border border-slate-100 mb-4 shadow-sm">
            <Text className="text-sm font-black text-slate-900 mb-2">Listing Status</Text>
            <View className="flex-row gap-2.5">
              <TouchableOpacity
                onPress={() => updateForm('isRented', false)}
                className={`flex-1 py-2.5 rounded-xl border flex-row items-center justify-center ${!form.isRented ? 'bg-emerald-50 border-emerald-600' : 'bg-slate-50 border-slate-200'}`}
              >
                <Ionicons name="checkmark-circle" size={16} color={!form.isRented ? '#059669' : '#94A3B8'} />
                <Text className={`text-xs font-bold ml-1.5 ${!form.isRented ? 'text-emerald-800' : 'text-slate-600'}`}>Available & Live</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => updateForm('isRented', true)}
                className={`flex-1 py-2.5 rounded-xl border flex-row items-center justify-center ${form.isRented ? 'bg-amber-50 border-amber-600' : 'bg-slate-50 border-slate-200'}`}
              >
                <Ionicons name="key" size={16} color={form.isRented ? '#D97706' : '#94A3B8'} />
                <Text className={`text-xs font-bold ml-1.5 ${form.isRented ? 'text-amber-800' : 'text-slate-600'}`}>Mark Rented Out</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Property Type Selection */}
          <View className="bg-white p-4 rounded-2xl border border-slate-100 mb-4 shadow-sm">
            <Text className="text-sm font-black text-slate-900 mb-2.5">Property Type</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
              {propertyTypes.map((type) => (
                <FilterChip
                  key={type}
                  label={type}
                  selected={form.type === type}
                  onPress={() => updateForm('type', type)}
                />
              ))}
            </ScrollView>
          </View>

          {/* Basic Details */}
          <View className="bg-white p-4 rounded-2xl border border-slate-100 mb-4 shadow-sm">
            <Text className="text-sm font-black text-slate-900 mb-3">Property Details</Text>

            <View className="mb-3">
              <Text className="text-xs font-bold text-slate-600 mb-1">Property Title *</Text>
              <TextInput
                className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 font-medium"
                value={form.title}
                onChangeText={(val) => updateForm('title', val)}
                placeholder="e.g. 3 BHK Luxury Villa in Whitefield"
              />
            </View>

            <View className="flex-row gap-3 mb-3">
              <View className="flex-1">
                <Text className="text-xs font-bold text-slate-600 mb-1">Rent / Price (₹/mo) *</Text>
                <TextInput
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 font-bold"
                  value={form.price}
                  onChangeText={(val) => updateForm('price', val)}
                  keyboardType="numeric"
                  placeholder="e.g. 35000"
                />
              </View>

              <View className="flex-1">
                <Text className="text-xs font-bold text-slate-600 mb-1">Built-up Area (sqft)</Text>
                <TextInput
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 font-medium"
                  value={form.area}
                  onChangeText={(val) => updateForm('area', val)}
                  keyboardType="numeric"
                  placeholder="e.g. 1800"
                />
              </View>
            </View>

            <View className="mb-1">
              <Text className="text-xs font-bold text-slate-600 mb-1">Address / Location *</Text>
              <TextInput
                className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 font-medium"
                value={form.address}
                onChangeText={(val) => updateForm('address', val)}
                placeholder="e.g. Indiranagar, Bangalore"
              />
            </View>
          </View>

          {/* Rooms and Furnishing */}
          {!isCommercial && (
            <View className="bg-white p-4 rounded-2xl border border-slate-100 mb-4 shadow-sm">
              <Text className="text-sm font-black text-slate-900 mb-3">Configuration & Furnishing</Text>

              {!isPGHostel && (
                <View>
                  <Text className="text-xs font-bold text-slate-600 mb-2">Bedrooms</Text>
                  <View className="flex-row flex-wrap mb-3">
                    {bedroomOptions.map((opt) => (
                      <FilterChip
                        key={opt}
                        label={`${opt} BHK`}
                        selected={form.bedrooms === opt}
                        onPress={() => updateForm('bedrooms', opt)}
                      />
                    ))}
                  </View>

                  <Text className="text-xs font-bold text-slate-600 mb-2">Bathrooms</Text>
                  <View className="flex-row flex-wrap mb-3">
                    {bathroomOptions.map((opt) => (
                      <FilterChip
                        key={opt}
                        label={`${opt} Bath`}
                        selected={form.bathrooms === opt}
                        onPress={() => updateForm('bathrooms', opt)}
                      />
                    ))}
                  </View>
                </View>
              )}

              <Text className="text-xs font-bold text-slate-600 mb-2">Furnishing Status</Text>
              <View className="flex-row flex-wrap">
                {furnishingOptions.map((opt) => (
                  <FilterChip
                    key={opt}
                    label={opt}
                    selected={form.furnishing === opt}
                    onPress={() => updateForm('furnishing', opt)}
                  />
                ))}
              </View>
            </View>
          )}

          {/* Amenities */}
          <View className="bg-white p-4 rounded-2xl border border-slate-100 mb-4 shadow-sm">
            <Text className="text-sm font-black text-slate-900 mb-2.5">Amenities Available</Text>
            <View className="flex-row flex-wrap">
              {amenitiesList.map((item) => {
                const isSelected = selectedAmenities.includes(item.name);
                return (
                  <FilterChip
                    key={item.name}
                    label={item.name}
                    selected={isSelected}
                    onPress={() => {
                      if (isSelected) {
                        setSelectedAmenities((prev) => prev.filter((a) => a !== item.name));
                      } else {
                        setSelectedAmenities((prev) => [...prev, item.name]);
                      }
                    }}
                  />
                );
              })}
            </View>
          </View>

          {/* Photos */}
          <View className="bg-white p-4 rounded-2xl border border-slate-100 mb-4 shadow-sm">
            <View className="flex-row justify-between items-center mb-2.5">
              <Text className="text-sm font-black text-slate-900">Property Photos</Text>
              <TouchableOpacity onPress={pickImage} className="flex-row items-center">
                <Ionicons name="camera-outline" size={16} color="#083281" />
                <Text className="text-xs font-bold text-[#083281] ml-1">+ Add Photo</Text>
              </TouchableOpacity>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row gap-2.5">
              {photos.map((uri, index) => (
                <View key={index} className="relative w-24 h-24 rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                  <Image source={{ uri }} className="w-full h-full object-cover" />
                  <TouchableOpacity
                    onPress={() => removePhoto(index)}
                    className="absolute top-1 right-1 bg-black/70 w-6 h-6 rounded-full items-center justify-center"
                  >
                    <Ionicons name="close" size={14} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              ))}

              <TouchableOpacity
                onPress={pickImage}
                className="w-24 h-24 rounded-xl border-2 border-dashed border-slate-300 items-center justify-center bg-slate-50"
              >
                <Ionicons name="add" size={24} color="#94A3B8" />
                <Text className="text-[10px] font-bold text-slate-500 mt-1">Upload</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>

          {/* Description */}
          <View className="bg-white p-4 rounded-2xl border border-slate-100 mb-6 shadow-sm">
            <Text className="text-sm font-black text-slate-900 mb-2">Description</Text>
            <TextInput
              className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm text-slate-900 min-h-[90px]"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              value={form.description}
              onChangeText={(val) => updateForm('description', val)}
              placeholder="Describe your property highlights, nearby landmarks, metro connectivity, rules, etc."
            />
          </View>

          {/* Save Button */}
          <PrimaryButton
            title={isUpdating ? 'Saving Changes...' : 'Save & Update Property'}
            onPress={handleUpdate}
            disabled={isUpdating}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
