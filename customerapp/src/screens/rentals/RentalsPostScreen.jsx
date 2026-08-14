import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Alert, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Ionicons } from '@expo/vector-icons';
import FilterChip from './components/FilterChip';
import PrimaryButton from './components/PrimaryButton';
import { amenitiesList } from './data/mockData';
import * as ImagePicker from 'expo-image-picker';
import apiClient, { uploadImage } from '../../api/client';
import { useStore } from '../../store/useStore';

export default function PostPropertyScreen({ navigation }) {
  const { user, location, addProperty, loadProperties } = useStore();
  const [isUploading, setIsUploading] = useState(false);

  const [form, setForm] = useState({
    title: '',
    type: 'Apartment',
    purpose: 'Rent',
    price: '',
    address: location || '',
    bedrooms: '2',
    bathrooms: '1',
    sharing: ['1'],
    hostelType: 'Mens',
    area: '',
    seats: '',
    furnishing: 'Semi Furnished',
    description: '',
  });
  const [photos, setPhotos] = useState([]);
  const [selectedAmenities, setSelectedAmenities] = useState([]);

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

  const handleSubmit = async () => {
    if (!form.title || !form.price || !form.address) {
      Alert.alert('Error', 'Please fill all required fields (Title, Price, Address).');
      return;
    }
    setIsUploading(true);
    try {
      // Upload photos if any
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

      const defaultImagesByType = {
        'House': 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800',
        'Apartment': 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800',
        'PG/Hostel': 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=800',
        'Villa': 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=800',
        'Commercial Space': 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800',
        'Warehouse': 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=800',
        'Coworking': 'https://images.unsplash.com/photo-1527192491265-7e15c55b1ed2?w=800',
      };

      const finalImages = uploadedUrls.length > 0 ? uploadedUrls : [
        defaultImagesByType[form.type] || 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800'
      ];

      const propertyData = {
        title: form.title,
        location: form.address,
        price: parseFloat(form.price) || 0,
        area: form.area ? `${form.area} sqft` : '1200 sqft',
        furnishing: isPGHostel ? 'Furnished' : form.furnishing,
        rating: 5.0,
        bedrooms: parseInt(form.bedrooms) || 1,
        bathrooms: parseInt(form.bathrooms) || 1,
        type: form.type,
        verified: true,
        noBrokerage: true,
        images: finalImages,
        description: form.description || 'Modern and spacious property with high connectivity and essential amenities.',
        amenities: selectedAmenities.length > 0 ? selectedAmenities : ['Parking', 'Water Supply', 'Security'],
        hostelType: isPGHostel ? form.hostelType : null,
        ownerId: user?.id || 'owner_user',
        owner: {
          name: user?.name || 'Property Owner',
          phone: user?.phone || '+91 98765 43210',
          image: user?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200',
        },
      };

      if (addProperty) {
        await addProperty(propertyData);
      } else {
        await apiClient.post('/properties', propertyData);
        if (loadProperties) await loadProperties();
      }
      
      Alert.alert(
        'Property Posted Successfully!',
        'Your listing is now live. You can manage, edit, and track leads in My Properties.',
        [
          { text: 'Done', onPress: () => navigation.goBack() },
          {
            text: 'View My Properties',
            onPress: () => {
              navigation.goBack();
              navigation.navigate('RentalsMyProperties');
            },
          },
        ]
      );
    } catch (error) {
      console.error('Error posting property:', error);
      Alert.alert('Error', 'Failed to post property. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const propertyTypes = ['House', 'Apartment', 'PG/Hostel', 'Villa', 'Commercial Space', 'Coworking', 'Warehouse'];
  const bedroomOptions = ['1', '2', '3', '4', '5+'];
  const bathroomOptions = ['1', '2', '3', '4+'];
  const furnishingOptions = ['Furnished', 'Semi Furnished', 'Unfurnished'];
  const sharingOptions = ['1', '2', '3', '4', '5'];
  const pgBathroomOptions = ['Common', 'Attached'];

  const isPGHostel = form.type === 'PG/Hostel';
  const isCommercial = form.type === 'Commercial Space' || form.type === 'Coworking' || form.type === 'Warehouse';

  // Synchronize form fields when property type switches
  useEffect(() => {
    if (isPGHostel) {
      setForm(prev => ({
        ...prev,
        bedrooms: '1',
        bathrooms: 'Common',
        sharing: ['1'],
        hostelType: 'Mens',
        area: '',
        seats: '',
      }));
    } else if (isCommercial) {
      setForm(prev => ({
        ...prev,
        bedrooms: '0',
        bathrooms: '0',
        sharing: [],
        area: '',
        seats: prev.type === 'Coworking' ? prev.seats || '' : '',
      }));
      // Filter out Water Supply, Gym, Meals, Hot Water, Locker from selection
      setSelectedAmenities(prev => prev.filter(name => name !== 'Water Supply' && name !== 'Gym' && name !== 'Meals' && name !== 'Hot Water' && name !== 'Locker'));
    } else {
      setForm(prev => ({
        ...prev,
        bathrooms: '1',
        area: '',
        seats: '',
      }));
      setSelectedAmenities([]);
    }
  }, [form.type]);

  const toggleSharingForm = (opt) => {
    const currentSharing = form.sharing || [];
    const newSharing = currentSharing.includes(opt)
      ? currentSharing.filter(s => s !== opt)
      : [...currentSharing, opt];
    setForm(prev => ({ ...prev, sharing: newSharing }));
  };

  const toggleAmenity = (name) => {
    setSelectedAmenities(prev =>
      prev.includes(name) ? prev.filter(a => a !== name) : [...prev, name]
    );
  };

  const displayedAmenities = isCommercial
    ? amenitiesList.filter(a => a.name !== 'Water Supply' && a.name !== 'Gym' && a.name !== 'Meals' && a.name !== 'Hot Water' && a.name !== 'Locker')
    : amenitiesList;

  return (
    <SafeAreaView style={{ flex: 1 }} className="bg-bg">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        {/* Header */}
        <View className="flex-row items-center px-5 py-3">
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            className="w-10 h-10 rounded-full bg-gray-50 items-center justify-center mr-3"
          >
            <Ionicons name="arrow-back" size={20} color="#111827" />
          </TouchableOpacity>
          <Text className="text-lg font-bold text-text-primary">Post Property</Text>
        </View>

        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} className="px-5">
          {/* Property Title */}
          <View className="mb-5">
            <Text className="text-sm font-bold text-text-primary mb-2">Property Title</Text>
            <TextInput
              value={form.title}
              onChangeText={(v) => updateForm('title', v)}
              placeholder="Enter property title"
              placeholderTextColor="#9CA3AF"
              className="bg-gray-50 rounded-xl px-4 py-3.5 text-base text-text-primary border border-gray-100"
            />
          </View>

          {/* Property Type */}
          <View className="mb-5">
            <Text className="text-sm font-bold text-text-primary mb-2">Property Type</Text>
            <View className="flex-row flex-wrap">
              {propertyTypes.map((type) => (
                <FilterChip
                  key={type}
                  label={type}
                  isActive={form.type === type}
                  onPress={() => updateForm('type', type)}
                />
              ))}
            </View>
          </View>

          {/* Purpose */}
          <View className="mb-5">
            <Text className="text-sm font-bold text-text-primary mb-2">Purpose</Text>
            <View className="flex-row bg-gray-50 rounded-xl p-1">
              {['Rent', 'Sale'].map((p) => (
                <TouchableOpacity
                  key={p}
                  onPress={() => updateForm('purpose', p)}
                  className={`flex-1 py-3 rounded-lg items-center ${form.purpose === p ? 'bg-primary' : ''}`}
                >
                  <Text className={`font-bold text-sm ${form.purpose === p ? 'text-white' : 'text-text-secondary'}`}>
                    {p}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Price */}
          <View className="mb-5">
            <Text className="text-sm font-bold text-text-primary mb-2">Price (₹)</Text>
            <TextInput
              value={form.price}
              onChangeText={(v) => updateForm('price', v)}
              placeholder="Enter price"
              placeholderTextColor="#9CA3AF"
              keyboardType="numeric"
              className="bg-gray-50 rounded-xl px-4 py-3.5 text-base text-text-primary border border-gray-100"
            />
          </View>

          {/* Address */}
          <View className="mb-5">
            <Text className="text-sm font-bold text-text-primary mb-2">Address</Text>
            <TextInput
              value={form.address}
              onChangeText={(v) => updateForm('address', v)}
              placeholder="Enter full address"
              placeholderTextColor="#9CA3AF"
              multiline
              numberOfLines={3}
              className="bg-gray-50 rounded-xl px-4 py-3.5 text-base text-text-primary border border-gray-100"
              style={{ minHeight: 80, textAlignVertical: 'top' }}
            />
          </View>

          {/* Area (sqft) - Visible only for Office */}
          {isCommercial && (
            <View className="mb-5">
              <Text className="text-sm font-bold text-text-primary mb-2">Area (sqft)</Text>
              <TextInput
                value={form.area}
                onChangeText={(v) => updateForm('area', v)}
                placeholder="Enter area in sqft (e.g. 1500)"
                placeholderTextColor="#9CA3AF"
                keyboardType="numeric"
                className="bg-gray-50 rounded-xl px-4 py-3.5 text-base text-text-primary border border-gray-100"
              />
            </View>
          )}

          {/* Number of Seats - Visible only for Coworking */}
          {form.type === 'Coworking' && (
            <View className="mb-5">
              <Text className="text-sm font-bold text-text-primary mb-2">Number of Seats</Text>
              <TextInput
                value={form.seats}
                onChangeText={(v) => updateForm('seats', v)}
                placeholder="Enter number of seats (e.g. 10)"
                placeholderTextColor="#9CA3AF"
                keyboardType="numeric"
                className="bg-gray-50 rounded-xl px-4 py-3.5 text-base text-text-primary border border-gray-100"
              />
            </View>
          )}

          {/* Bedrooms/Sharing & Bathrooms - Hidden if Office */}
          {!isCommercial && (
            <View className="flex-row gap-4 mb-5">
              {isPGHostel ? (
                /* Sharing Capacity */
                <View className="flex-1">
                  <Text className="text-sm font-bold text-text-primary mb-2">Sharing (Beds)</Text>
                  <View className="flex-row flex-wrap">
                    {sharingOptions.map((opt) => {
                      const isSelected = form.sharing && form.sharing.includes(opt);
                      return (
                        <TouchableOpacity
                          key={opt}
                          onPress={() => toggleSharingForm(opt)}
                          className={`w-11 h-11 rounded-xl items-center justify-center mr-2 mb-2 ${
                            isSelected ? 'bg-primary' : 'bg-gray-50 border border-gray-100'
                          }`}
                        >
                          <Text className={`text-sm font-bold ${isSelected ? 'text-white' : 'text-text-secondary'}`}>
                            {opt}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ) : (
                /* Bedrooms Selection */
                <View className="flex-1">
                  <Text className="text-sm font-bold text-text-primary mb-2">Bedrooms</Text>
                  <View className="flex-row flex-wrap">
                    {bedroomOptions.map((opt) => (
                      <TouchableOpacity
                        key={opt}
                        onPress={() => updateForm('bedrooms', opt)}
                        className={`w-11 h-11 rounded-xl items-center justify-center mr-2 mb-2 ${
                          form.bedrooms === opt ? 'bg-primary' : 'bg-gray-50 border border-gray-100'
                        }`}
                      >
                        <Text className={`text-sm font-bold ${form.bedrooms === opt ? 'text-white' : 'text-text-secondary'}`}>
                          {opt}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}
              
              <View className="flex-1">
                <Text className="text-sm font-bold text-text-primary mb-2">Bathrooms</Text>
                <View className="flex-row flex-wrap">
                  {isPGHostel ? (
                    /* Common vs Attached Bathrooms for PG/Hostel */
                    pgBathroomOptions.map((opt) => (
                      <TouchableOpacity
                        key={opt}
                        onPress={() => updateForm('bathrooms', opt)}
                        className={`px-4 py-2.5 rounded-xl items-center justify-center mr-2 mb-2 ${
                          form.bathrooms === opt ? 'bg-primary' : 'bg-gray-50 border border-gray-100'
                        }`}
                      >
                        <Text className={`text-sm font-bold ${form.bathrooms === opt ? 'text-white' : 'text-text-secondary'}`}>
                          {opt}
                        </Text>
                      </TouchableOpacity>
                    ))
                  ) : (
                    /* Bathroom count for standard residential */
                    bathroomOptions.map((opt) => (
                      <TouchableOpacity
                        key={opt}
                        onPress={() => updateForm('bathrooms', opt)}
                        className={`w-11 h-11 rounded-xl items-center justify-center mr-2 mb-2 ${
                          form.bathrooms === opt ? 'bg-primary' : 'bg-gray-50 border border-gray-100'
                        }`}
                      >
                        <Text className={`text-sm font-bold ${form.bathrooms === opt ? 'text-white' : 'text-text-secondary'}`}>
                          {opt}
                        </Text>
                      </TouchableOpacity>
                    ))
                  )}
                </View>
              </View>
            </View>
          )}

          {/* Hostel Type (Only for PG/Hostel) */}
          {isPGHostel && (
            <View className="mb-5">
              <Text className="text-sm font-bold text-text-primary mb-2">Hostel Type</Text>
              <View className="flex-row flex-wrap">
                {['Mens', 'Womens', 'Co-living'].map((opt) => (
                  <FilterChip
                    key={opt}
                    label={opt}
                    isActive={form.hostelType === opt}
                    onPress={() => updateForm('hostelType', opt)}
                  />
                ))}
              </View>
            </View>
          )}

          {/* Amenities (Visible for PG/Hostel or Office) */}
          {(isPGHostel || isCommercial) && (
            <View className="mb-5">
              <Text className="text-sm font-bold text-text-primary mb-2">Amenities</Text>
              <View className="flex-row flex-wrap">
                {displayedAmenities && displayedAmenities.map((amenity) => {
                  const isSelected = selectedAmenities.includes(amenity.name);
                  return (
                    <FilterChip
                      key={amenity.id}
                      label={amenity.name}
                      isActive={isSelected}
                      onPress={() => toggleAmenity(amenity.name)}
                    />
                  );
                })}
              </View>
            </View>
          )}

          {/* Furnishing */}
          {!isPGHostel && (
            <View className="mb-5">
              <Text className="text-sm font-bold text-text-primary mb-2">Furnishing</Text>
              <View className="flex-row flex-wrap">
                {furnishingOptions.map((opt) => (
                  <FilterChip
                    key={opt}
                    label={opt}
                    isActive={form.furnishing === opt}
                    onPress={() => updateForm('furnishing', opt)}
                  />
                ))}
              </View>
            </View>
          )}

          {/* Description */}
          <View className="mb-5">
            <Text className="text-sm font-bold text-text-primary mb-2">Description</Text>
            <TextInput
              value={form.description}
              onChangeText={(v) => updateForm('description', v)}
              placeholder="Describe your property..."
              placeholderTextColor="#9CA3AF"
              multiline
              numberOfLines={5}
              className="bg-gray-50 rounded-xl px-4 py-3.5 text-base text-text-primary border border-gray-100"
              style={{ minHeight: 120, textAlignVertical: 'top' }}
            />
          </View>

          {/* Photo Upload */}
          <View className="mb-8">
            <Text className="text-sm font-bold text-text-primary mb-2">Photos</Text>
            <View className="flex-row flex-wrap">
              {photos.map((uri, index) => (
                <View key={index} className="w-20 h-20 rounded-xl mr-3 mb-3 relative overflow-hidden border border-gray-200">
                  <Image source={{ uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                  <TouchableOpacity
                    onPress={() => setPhotos(prev => prev.filter((_, i) => i !== index))}
                    className="absolute top-1 right-1 bg-black/50 rounded-full w-5 h-5 items-center justify-center"
                  >
                    <Ionicons name="close" size={14} color="#FFF" />
                  </TouchableOpacity>
                </View>
              ))}
              <TouchableOpacity
                onPress={pickImage}
                className="w-20 h-20 rounded-xl bg-primary-light border-2 border-dashed border-primary/30 items-center justify-center mr-3 mb-3"
                activeOpacity={0.7}
              >
                <Ionicons name="camera-outline" size={24} color="#083281" />
                <Text className="text-[10px] text-primary mt-0.5">Add</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Submit */}
          <View className="mb-10">
            {isUploading ? (
              <View className="h-14 bg-primary rounded-xl items-center justify-center flex-row">
                <ActivityIndicator color="#fff" />
                <Text className="text-white font-bold text-base ml-2">Posting...</Text>
              </View>
            ) : (
              <PrimaryButton
                title="Post Property"
                onPress={handleSubmit}
              />
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

