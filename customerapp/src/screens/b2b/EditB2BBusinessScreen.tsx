import React, { useState } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, Alert, Image, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import apiClient, { uploadImage } from '../../api/client';
import { globalStyles, colors } from './b2bStyles';
import { useStore } from '../../store/useStore';

const fallbackB2bSubcategories = [
  { id: 'b2b-pharmaceuticals', name: 'Pharmaceuticals', icon: 'flask-outline' },
  { id: 'b2b-electronics', name: 'Electronics', icon: 'hardware-chip-outline' },
  { id: 'b2b-textiles', name: 'Textiles', icon: 'shirt-outline' },
  { id: 'b2b-agriculture', name: 'Agriculture', icon: 'leaf-outline' },
  { id: 'b2b-machinery', name: 'Machinery', icon: 'construct-outline' },
  { id: 'b2b-furniture', name: 'Furniture', icon: 'bed-outline' },
  { id: 'b2b-solar-renewable', name: 'Solar & Renewable', icon: 'sunny-outline' },
  { id: 'b2b-medical-equipment', name: 'Medical Equipment', icon: 'medkit-outline' },
  { id: 'b2b-jewellery', name: 'Jewellery', icon: 'diamond-outline' },
  { id: 'b2b-toys', name: 'Toys', icon: 'cube-outline' },
  { id: 'b2b-packaging', name: 'Packaging', icon: 'cube' },
  { id: 'b2b-food-processing', name: 'Food Processing', icon: 'restaurant-outline' },
  { id: 'b2b-software-ai', name: 'Software & AI', icon: 'code-slash-outline' },
  { id: 'b2b-healthcare', name: 'Healthcare', icon: 'fitness-outline' },
  { id: 'b2b-medical-coding-bpo', name: 'Medical Coding / BPO', icon: 'headset-outline' },
  { id: 'b2b-logistics-freight', name: 'Logistics & Freight', icon: 'bus-outline' },
  { id: 'b2b-legal-ca', name: 'Legal & CA', icon: 'scale-outline' },
  { id: 'b2b-education-training', name: 'Education & Training', icon: 'school-outline' }
];

export default function EditB2BBusinessScreen({ route }: any) {
  const { business } = route.params;
  const navigation = useNavigation<any>();
  const { subcategories } = useStore();
  
  const b2bSubcategories = subcategories.filter(s => s.categoryId === 'b2b');
  const activeB2bSubcats = b2bSubcategories.length > 0 ? b2bSubcategories : fallbackB2bSubcategories;

  const isPredefined = activeB2bSubcats.some(s => s.name.toLowerCase().trim() === (business?.category || '').toLowerCase().trim());
  
  const [name, setName] = useState(business?.name || '');
  const [selectedDropdownCategory, setSelectedDropdownCategory] = useState(isPredefined ? business?.category : (business?.category ? 'Other' : ''));
  const [customCategoryText, setCustomCategoryText] = useState(isPredefined ? '' : (business?.category || ''));
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [location, setLocation] = useState(business?.location || '');
  const [email, setEmail] = useState(business?.email || '');
  
  // Format incoming phone number to maximum 10 digits
  const formatPhone = (val: string) => {
    if (!val) return '';
    return val.replace(/[^0-9]/g, '').slice(-10);
  };
  const [phone, setPhone] = useState(formatPhone(business?.phone || ''));
  const [description, setDescription] = useState(business?.description || '');
  
  // Image & Brochure states
  const [images, setImages] = useState<string[]>(business?.images || []);
  const [brochure, setBrochure] = useState<string | null>(business?.brochure || null);
  const [brochureName, setBrochureName] = useState<string>(business?.brochure ? business.brochure.split('/').pop() || 'brochure.pdf' : '');
  
  const [loading, setLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const handlePhoneChange = (text: string) => {
    const cleaned = text.replace(/[^0-9]/g, '');
    if (cleaned.length <= 10) {
      setPhone(cleaned);
    }
  };

  const pickImages = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Permission to access the media library is required to pick photos!');
      return;
    }

    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.8,
    });

    if (!result.canceled) {
      const selectedUris = result.assets.map(asset => asset.uri);
      setImages(prev => [...prev, ...selectedUris]);
    }
  };

  const removeImage = (indexToRemove: number) => {
    setImages(prev => prev.filter((_, index) => index !== indexToRemove));
  };

  const pickBrochure = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setBrochure(result.assets[0].uri);
        setBrochureName(result.assets[0].name);
      }
    } catch (error) {
      console.error('Error picking document:', error);
    }
  };

  const handleUpdate = async () => {
    const categoryToSend = selectedDropdownCategory === 'Other' ? customCategoryText.trim() : selectedDropdownCategory;

    if (!name || !categoryToSend || !location || !email) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }
    
    setLoading(true);
    setIsUploading(true);
    try {
      // Upload new local images if any, keep existing remote URLs
      const uploadedImages = await Promise.all(
        images.map(async (uri) => {
          if (uri.startsWith('http://') || uri.startsWith('https://')) {
            return uri;
          }
          return await uploadImage(uri);
        })
      );

      // Upload new brochure if any, keep existing remote URL
      let uploadedBrochure = brochure;
      if (brochure && !brochure.startsWith('http://') && !brochure.startsWith('https://')) {
        uploadedBrochure = await uploadImage(brochure);
      }

      await apiClient.put(`/b2b/${business.id}`, {
        name,
        category: categoryToSend,
        location,
        email,
        phone,
        description,
        images: uploadedImages,
        brochure: uploadedBrochure
      });
      
      Alert.alert('Success', 'Business updated successfully', [
        { text: 'OK', onPress: () => navigation.goBack() }
      ]);
    } catch (error) {
      console.error('Update failed', error);
      Alert.alert('Error', 'Failed to update business details.');
    } finally {
      setLoading(false);
      setIsUploading(false);
    }
  };

  return (
    <SafeAreaView style={globalStyles.container}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 20 }}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginRight: 15 }}>
          <LucideIcon name="ArrowLeft" size={24} color={colors.textMain} />
        </TouchableOpacity>
        <Text style={globalStyles.heading}>Edit Business</Text>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }} keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
      <ScrollView contentContainerStyle={{ padding: 20 }}>
        <View style={globalStyles.card}>
          <Text style={globalStyles.heading2}>Business Details</Text>
          
          <Text style={[globalStyles.textMuted, { marginTop: 15, marginBottom: 5 }]}>Business Name <Text style={{color:"red"}}>*</Text></Text>
          <TextInput
            style={globalStyles.input}
            placeholder="e.g. Acme Corp"
            value={name}
            onChangeText={setName}
          />

          <Text style={[globalStyles.textMuted, { marginTop: 15, marginBottom: 5 }]}>Category <Text style={{color:"red"}}>*</Text></Text>
          <TouchableOpacity 
            style={[globalStyles.input, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
            onPress={() => setShowCategoryDropdown(!showCategoryDropdown)}
          >
            <Text style={{ color: selectedDropdownCategory ? colors.textMain : colors.textLight }}>
              {selectedDropdownCategory || 'Select a Category'}
            </Text>
            <LucideIcon name={showCategoryDropdown ? 'ChevronUp' : 'ChevronDown'} size={20} color={colors.textMuted} />
          </TouchableOpacity>

          {showCategoryDropdown && (
            <View style={styles.dropdownContainer}>
              <ScrollView nestedScrollEnabled={true} style={{ maxHeight: 200 }}>
                {activeB2bSubcats.map((cat, idx) => (
                  <TouchableOpacity 
                    key={idx}
                    style={styles.dropdownOption}
                    onPress={() => {
                      setSelectedDropdownCategory(cat.name);
                      setShowCategoryDropdown(false);
                    }}
                  >
                    <Text style={styles.dropdownOptionText}>{cat.name}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity 
                  style={[styles.dropdownOption, { borderBottomWidth: 0 }]}
                  onPress={() => {
                    setSelectedDropdownCategory('Other');
                    setShowCategoryDropdown(false);
                  }}
                >
                  <Text style={[styles.dropdownOptionText, { color: colors.primary, fontWeight: 'bold' }]}>Other (Custom Category)</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          )}

          {selectedDropdownCategory === 'Other' && (
            <View style={{ marginTop: 5 }}>
              <Text style={[globalStyles.textMuted, { marginTop: 10, marginBottom: 5 }]}>Enter Custom Category Name <Text style={{color:"red"}}>*</Text></Text>
              <TextInput 
                style={globalStyles.input} 
                placeholder="e.g. Space Tech, AI Consulting" 
                value={customCategoryText}
                onChangeText={setCustomCategoryText}
              />
            </View>
          )}

          <Text style={[globalStyles.textMuted, { marginTop: 15, marginBottom: 5 }]}>Location <Text style={{color:"red"}}>*</Text></Text>
          <TextInput
            style={globalStyles.input}
            placeholder="e.g. Mumbai, MH"
            value={location}
            onChangeText={setLocation}
          />

          <Text style={[globalStyles.textMuted, { marginTop: 15, marginBottom: 5 }]}>Email <Text style={{color:"red"}}>*</Text></Text>
          <TextInput
            style={globalStyles.input}
            placeholder="e.g. hello@acme.com"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
          />

          <Text style={[globalStyles.textMuted, { marginTop: 15, marginBottom: 5 }]}>Mobile Number</Text>
          <TextInput
            style={globalStyles.input}
            placeholder="e.g. 9876543210"
            value={phone}
            onChangeText={handlePhoneChange}
            keyboardType="number-pad"
            maxLength={10}
          />

          <Text style={[globalStyles.textMuted, { marginTop: 15, marginBottom: 5 }]}>Description</Text>
          <TextInput
            style={[globalStyles.input, { height: 100, textAlignVertical: 'top' }]}
            placeholder="Tell us about your business..."
            multiline
            value={description}
            onChangeText={setDescription}
          />

          {/* Business Photos */}
          <Text style={styles.label}>Business Photos</Text>
          <View style={styles.photosContainer}>
            {images.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imagesScroll}>
                {images.map((uri, index) => (
                  <View key={index} style={styles.imageWrapper}>
                    <Image source={{ uri }} style={styles.uploadedImage} />
                    <TouchableOpacity style={styles.deleteImgBtn} onPress={() => removeImage(index)}>
                      <LucideIcon name="X" size={12} color="#fff" />
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            )}
            <TouchableOpacity style={styles.uploadBtn} onPress={pickImages}>
              <LucideIcon name="Camera" size={24} color={colors.primary} />
              <Text style={styles.uploadBtnText}>Upload Images</Text>
            </TouchableOpacity>
          </View>

          {/* Business Brochure */}
          <Text style={styles.label}>Business Brochure (PDF / Image)</Text>
          <View style={styles.photosContainer}>
            {brochure ? (
              <View style={styles.brochurePreviewContainer}>
                <LucideIcon name="FileText" size={28} color={colors.primary} />
                <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
                  <Text style={styles.brochureNameText} numberOfLines={1}>
                    {brochureName || 'brochure.pdf'}
                  </Text>
                </View>
                <TouchableOpacity style={styles.deleteBrochureBtn} onPress={() => { setBrochure(null); setBrochureName(''); }}>
                  <LucideIcon name="Trash2" size={18} color={colors.danger} />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.uploadBtn} onPress={pickBrochure}>
                <LucideIcon name="Paperclip" size={24} color={colors.primary} />
                <Text style={styles.uploadBtnText}>Upload Brochure</Text>
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity 
            style={[globalStyles.btnPrimary, { marginTop: 25 }]}
            onPress={handleUpdate}
            disabled={loading || isUploading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={globalStyles.btnPrimaryText}>Save Changes</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 14,
    color: colors.textMuted,
    marginTop: 15,
    marginBottom: 5,
    fontWeight: 'bold',
  },
  photosContainer: {
    marginVertical: 5,
    backgroundColor: '#fafafa',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    padding: 10,
    marginBottom: 15,
  },
  imagesScroll: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  imageWrapper: {
    position: 'relative',
    marginRight: 10,
    marginTop: 5,
  },
  uploadedImage: {
    width: 70,
    height: 70,
    borderRadius: 8,
  },
  deleteImgBtn: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: colors.danger,
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 1.41,
    elevation: 2,
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderStyle: 'dashed',
    borderRadius: 12,
    marginTop: 5,
    gap: 8,
    backgroundColor: '#fff',
  },
  uploadBtnText: {
    color: colors.primary,
    fontWeight: 'bold',
    fontSize: 14,
  },
  brochurePreviewContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    padding: 10,
    marginVertical: 5,
  },
  brochureNameText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: colors.textMain,
  },
  deleteBrochureBtn: {
    padding: 5,
  },
  dropdownContainer: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    marginTop: -5,
    marginBottom: 15,
    paddingHorizontal: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  dropdownOption: {
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  dropdownOptionText: {
    fontSize: 14,
    color: colors.textMain,
  },
});
