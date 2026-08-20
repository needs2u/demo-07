import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TextInput, StyleSheet, TouchableOpacity, Modal, KeyboardAvoidingView, Platform, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LucideIcon } from '../../components/LucideIcon';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { colors, globalStyles } from './b2bStyles';
import { useStore } from '../../store/useStore';
import apiClient, { uploadImage } from '../../api/client';
import { ActivityIndicator } from 'react-native';
import { SERVICE_IMAGES } from '../../constants/mockData';

const B2B_CATEGORY_IMAGES: Record<string, any> = {
  'b2b-pharmaceuticals': require('../../../assets/picsn/b2b_pharmaceuticals.png'),
  'b2b-electronics': require('../../../assets/picsn/b2b_electronics.png'),
  'b2b-textiles': require('../../../assets/picsn/b2b_textiles.png'),
  'b2b-agriculture': require('../../../assets/picsn/b2b_agriculture.png'),
  'b2b-machinery': require('../../../assets/picsn/b2b_machinery.png'),
  'b2b-furniture': require('../../../assets/picsn/b2b_furniture.png'),
  'b2b-solar-renewable': require('../../../assets/picsn/b2b_solar_renewable.png'),
  'b2b-medical-equipment': require('../../../assets/picsn/b2b_medical_equipment.png'),
  'b2b-jewellery': require('../../../assets/picsn/b2b_jewellery.png'),
  'b2b-toys': require('../../../assets/picsn/b2b_toys.png'),
  'b2b-packaging': require('../../../assets/withnobg/packunpack.png'),
  'b2b-food-processing': require('../../../assets/picsn/b2b_food_processing.png'),
  'b2b-software-ai': require('../../../assets/withnobg/mobilerepair.png'),
  'b2b-healthcare': require('../../../assets/picsn/b2b_healthcare.png'),
  'b2b-medical-coding-bpo': require('../../../assets/picsn/b2b_medical_coding_bpo.png'),
  'b2b-logistics-freight': require('../../../assets/n2pics/delivery.png'),
  'b2b-legal-ca': require('../../../assets/picsn/b2b_legal_ca.png'),
  'b2b-education-training': require('../../../assets/picsn/b2b_education_training.png'),

  'Pharmaceuticals': require('../../../assets/picsn/b2b_pharmaceuticals.png'),
  'Electronics': require('../../../assets/picsn/b2b_electronics.png'),
  'Textiles': require('../../../assets/picsn/b2b_textiles.png'),
  'Agriculture': require('../../../assets/picsn/b2b_agriculture.png'),
  'Machinery': require('../../../assets/picsn/b2b_machinery.png'),
  'Furniture': require('../../../assets/picsn/b2b_furniture.png'),
  'Solar & Renewable': require('../../../assets/picsn/b2b_solar_renewable.png'),
  'Medical Equipment': require('../../../assets/picsn/b2b_medical_equipment.png'),
  'Jewellery': require('../../../assets/picsn/b2b_jewellery.png'),
  'Toys': require('../../../assets/picsn/b2b_toys.png'),
  'Packaging': require('../../../assets/withnobg/packunpack.png'),
  'Food Processing': require('../../../assets/picsn/b2b_food_processing.png'),
  'Software & AI': require('../../../assets/withnobg/mobilerepair.png'),
  'Healthcare': require('../../../assets/picsn/b2b_healthcare.png'),
  'Medical Coding / BPO': require('../../../assets/picsn/b2b_medical_coding_bpo.png'),
  'Logistics & Freight': require('../../../assets/n2pics/delivery.png'),
  'Legal & CA': require('../../../assets/picsn/b2b_legal_ca.png'),
  'Education & Training': require('../../../assets/picsn/b2b_education_training.png'),
};

const fallbackB2bSubcategories = [
  { id: 'b2b-pharmaceuticals', name: 'Pharmaceuticals', icon: 'FlaskConical', imageKey: 'b2b_pharmaceuticals' },
  { id: 'b2b-electronics', name: 'Electronics', icon: 'Cpu', imageKey: 'b2b_electronics' },
  { id: 'b2b-textiles', name: 'Textiles', icon: 'Shirt', imageKey: 'b2b_textiles' },
  { id: 'b2b-agriculture', name: 'Agriculture', icon: 'Leaf', imageKey: 'b2b_agriculture' },
  { id: 'b2b-machinery', name: 'Machinery', icon: 'Wrench', imageKey: 'b2b_machinery' },
  { id: 'b2b-furniture', name: 'Furniture', icon: 'BedDouble', imageKey: 'b2b_furniture' },
  { id: 'b2b-solar-renewable', name: 'Solar & Renewable', icon: 'Sun', imageKey: 'b2b_solar_renewable' },
  { id: 'b2b-medical-equipment', name: 'Medical Equipment', icon: 'BriefcaseMedical', imageKey: 'b2b_medical_equipment' },
  { id: 'b2b-jewellery', name: 'Jewellery', icon: 'Gem', imageKey: 'b2b_jewellery' },
  { id: 'b2b-toys', name: 'Toys', icon: 'Box', imageKey: 'b2b_toys' },
  { id: 'b2b-packaging', name: 'Packaging', icon: 'Box', imageKey: 'b2b_packaging' },
  { id: 'b2b-food-processing', name: 'Food Processing', icon: 'Utensils', imageKey: 'b2b_food_processing' },
  { id: 'b2b-software-ai', name: 'Software & AI', icon: 'Code', imageKey: 'b2b_software_ai' },
  { id: 'b2b-healthcare', name: 'Healthcare', icon: 'Activity', imageKey: 'b2b_healthcare' },
  { id: 'b2b-medical-coding-bpo', name: 'Medical Coding / BPO', icon: 'Headset', imageKey: 'b2b_medical_coding_bpo' },
  { id: 'b2b-logistics-freight', name: 'Logistics & Freight', icon: 'Truck', imageKey: 'b2b_logistics_freight' },
  { id: 'b2b-legal-ca', name: 'Legal & CA', icon: 'Scale', imageKey: 'b2b_legal_ca' },
  { id: 'b2b-education-training', name: 'Education & Training', icon: 'GraduationCap', imageKey: 'b2b_education_training' }
];

export default function B2BHomeScreen({ navigation, route }: any) {
  const { subcategories, loadSubcategories, location } = useStore();
  const [showAddBusiness, setShowAddBusiness] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [brochure, setBrochure] = useState<string | null>(null);
  const [brochureName, setBrochureName] = useState<string>('');
  const [isUploading, setIsUploading] = useState(false);

  // Text inputs states
  const [bizName, setBizName] = useState('');
  const [bizCategory, setBizCategory] = useState('');
  const [bizLocation, setBizLocation] = useState(location || '');
  const [bizEmail, setBizEmail] = useState('');
  const [bizPhone, setBizPhone] = useState('');
  const [bizDescription, setBizDescription] = useState('');

  useEffect(() => {
    loadSubcategories('b2b');
  }, []);

  const b2bSubcategories = subcategories.filter(s => s.categoryId === 'b2b');
  const activeB2bSubcats = b2bSubcategories.length > 0 ? b2bSubcategories : fallbackB2bSubcategories;

  const mainCategories = activeB2bSubcats.slice(0, 12);
  const pillCategories = activeB2bSubcats.slice(12);

  const pickImages = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      alert('Permission to access the media library is required to pick photos!');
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
      alert('Failed to pick document.');
    }
  };

  const handleClose = () => {
    setShowAddBusiness(false);
    setImages([]);
    setBrochure(null);
    setBrochureName('');
    setBizName('');
    setBizCategory('');
    setBizLocation(location || '');
    setBizEmail('');
    setBizDescription('');
  };

  const handleSubmit = async () => {
    if (!bizName.trim() || !bizCategory.trim() || !bizLocation.trim() || !bizEmail.trim()) {
      alert('Please fill out all required fields marked with *');
      return;
    }

    setIsUploading(true);
    try {
      const uploadedImages = await Promise.all(images.map(uri => uploadImage(uri)));
      const uploadedBrochure = brochure ? await uploadImage(brochure) : null;

      await apiClient.post('/b2b', {
        name: bizName,
        category: bizCategory,
        location: bizLocation,
        email: bizEmail,
        phone: bizPhone,
        description: bizDescription,
        images: uploadedImages,
        brochure: uploadedBrochure
      });
      alert('Business listed successfully! It is now visible to buyers.');
      handleClose();
    } catch (error) {
      console.error('Error listing business:', error);
      alert('Failed to list business. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const isEmbedded = route?.params?.embedded;
  const ContainerComponent = isEmbedded ? View : SafeAreaView;

  return (
    <ContainerComponent style={globalStyles.container}>
      {/* Top Header Row with Back Button */}
      {!isEmbedded && (
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#ffffff' }}>
          <TouchableOpacity 
            onPress={() => {
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.navigate('Main', { screen: 'HomeTab' });
              }
            }}
            style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#f8fafc', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#e2e8f0' }}
            activeOpacity={0.7}
          >
            <LucideIcon name="ArrowLeft" size={20} color="#1e293b" />
          </TouchableOpacity>
        </View>
      )}

      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        


        {/* Prominent "Add Business" Banner */}
        <View style={styles.bannerContainer}>
          <View style={styles.addBusinessBanner}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.bannerTitle}>List Your Business for FREE</Text>
              <Text style={styles.bannerSubtitle}>Connect with thousands of buyers instantly and grow your sales.</Text>
              <TouchableOpacity 
                style={styles.bannerBtn} 
                onPress={() => setShowAddBusiness(true)}
              >
                <Text style={styles.bannerBtnText}>Add Business Now</Text>
                <LucideIcon name="ArrowRight" size={16} color={colors.primary} />
              </TouchableOpacity>
            </View>
            <LucideIcon name="Briefcase" size={60} color="rgba(255,255,255,0.2)" style={{ position: 'absolute', right: -10, bottom: -10 }} />
          </View>
        </View>


        {/* Main Categories Grid */}
        <View style={styles.gridContainer}>
          {mainCategories.map((cat, i) => {
            const catImg = B2B_CATEGORY_IMAGES[cat.id] ||
                           B2B_CATEGORY_IMAGES[cat.name] ||
                           SERVICE_IMAGES[cat.imageKey || ''] ||
                           SERVICE_IMAGES[cat.id?.replace(/-/g, '_') || ''] ||
                           SERVICE_IMAGES[cat.id] ||
                           SERVICE_IMAGES[cat.name];
            return (
              <TouchableOpacity 
                key={i} 
                style={styles.gridItem}
                onPress={() => navigation.navigate('B2BTabs', { screen: 'B2BSearch', params: { category: cat.name } })}
              >
                <View style={styles.iconCircle}>
                  {catImg ? (
                    <Image source={typeof catImg === 'string' ? { uri: catImg } : catImg} style={{ width: 56, height: 56 }} resizeMode="contain" />
                  ) : (
                    <LucideIcon name={(cat.icon || 'HelpCircle') as any} size={28} color={colors.primary} />
                  )}
                </View>
                <Text style={styles.gridText} numberOfLines={2}>{cat.name}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Services & Pill Categories */}
        <View style={styles.titleSection}>
          <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#0f172a' }}>More Services</Text>
        </View>
        <View style={styles.pillContainer}>
          {pillCategories.map((cat, i) => {
            const catImg = B2B_CATEGORY_IMAGES[cat.id] ||
                           B2B_CATEGORY_IMAGES[cat.name] ||
                           SERVICE_IMAGES[cat.imageKey || ''] ||
                           SERVICE_IMAGES[cat.id?.replace(/-/g, '_') || ''] ||
                           SERVICE_IMAGES[cat.id] ||
                           SERVICE_IMAGES[cat.name];
            return (
              <TouchableOpacity 
                key={i} 
                style={styles.pillItem}
                onPress={() => navigation.navigate('B2BSearch', { category: cat.name })}
              >
                {catImg ? (
                  <View style={{ width: 22, height: 22, borderRadius: 6, overflow: 'hidden', marginRight: 2 }}>
                    <Image source={typeof catImg === 'string' ? { uri: catImg } : catImg} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
                  </View>
                ) : (
                  <LucideIcon name={(cat.icon || 'HelpCircle') as any} size={16} color={colors.warning} />
                )}
                <Text style={styles.pillText}>{cat.name}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

      </ScrollView>

      {/* Add Business Modal */}
      <Modal visible={showAddBusiness} animationType="slide" transparent={true}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 }}>
              <View>
                <Text style={globalStyles.heading2}>List Your Business</Text>
                <Text style={globalStyles.textMuted}>Reach millions of B2B buyers today.</Text>
              </View>
              <TouchableOpacity onPress={handleClose}>
                <LucideIcon name="XCircle" size={32} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            
            <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 10 }}>
              <Text style={styles.label}>Business / Company Name *</Text>
              <TextInput 
                style={styles.input} 
                placeholder="e.g. Apex Manufacturing Solutions" 
                value={bizName}
                onChangeText={setBizName}
              />
              
              <Text style={styles.label}>Primary Industry / Category *</Text>
              <TextInput 
                style={styles.input} 
                placeholder="e.g. Pharmaceuticals, Electronics" 
                value={bizCategory}
                onChangeText={setBizCategory}
              />
              
              <Text style={styles.label}>City & State *</Text>
              <TextInput 
                style={styles.input} 
                placeholder="e.g. Mumbai, MH" 
                value={bizLocation}
                onChangeText={setBizLocation}
              />

              <Text style={styles.label}>Business Email *</Text>
              <TextInput 
                style={styles.input} 
                placeholder="contact@company.com" 
                keyboardType="email-address" 
                value={bizEmail}
                onChangeText={setBizEmail}
              />

              <Text style={styles.label}>Contact Phone</Text>
              <TextInput 
                style={styles.input} 
                placeholder="+91 9876543210" 
                keyboardType="phone-pad" 
                value={bizPhone}
                onChangeText={setBizPhone}
              />
              
              <Text style={styles.label}>Brief Description</Text>
              <TextInput 
                style={[styles.input, { height: 100 }]} 
                placeholder="What products or services do you offer?" 
                multiline 
                textAlignVertical="top" 
                value={bizDescription}
                onChangeText={setBizDescription}
              />

              <Text style={styles.label}>Business Photos</Text>
              <View style={styles.photosContainer}>
                {images.length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.imagesScroll}>
                    {images.map((uri, index) => (
                      <View key={index} style={styles.imageWrapper}>
                        <Image source={{ uri }} style={styles.uploadedImage} />
                        <TouchableOpacity style={styles.deleteImgBtn} onPress={() => removeImage(index)}>
                          <LucideIcon name="X" size={16} color="#fff" />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </ScrollView>
                )}
                <TouchableOpacity style={styles.uploadBtn} onPress={pickImages}>
                  <LucideIcon name="Camera" size={32} color={colors.primary} />
                  <Text style={styles.uploadBtnText}>Upload Images</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.label}>Business Brochure (PDF / Image)</Text>
              <View style={styles.photosContainer}>
                {brochure ? (
                  <View style={styles.brochurePreviewContainer}>
                    <LucideIcon name="FileText" size={36} color={colors.primary} />
                    <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
                      <Text style={styles.brochureNameText} numberOfLines={1}>
                        {brochureName || 'brochure.pdf'}
                      </Text>
                    </View>
                    <TouchableOpacity style={styles.deleteBrochureBtn} onPress={() => { setBrochure(null); setBrochureName(''); }}>
                      <LucideIcon name="Trash2" size={20} color={colors.danger} />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity style={styles.uploadBtn} onPress={pickBrochure}>
                    <LucideIcon name="Paperclip" size={32} color={colors.primary} />
                    <Text style={styles.uploadBtnText}>Upload Brochure</Text>
                  </TouchableOpacity>
                )}
              </View>

              {isUploading ? (
                <View style={[globalStyles.btnPrimary, { marginVertical: 30, flexDirection: 'row', gap: 10 }]}>
                  <ActivityIndicator color="#fff" />
                  <Text style={globalStyles.btnPrimaryText}>Uploading...</Text>
                </View>
              ) : (
                <TouchableOpacity style={[globalStyles.btnPrimary, { marginVertical: 30 }]} onPress={handleSubmit}>
                  <Text style={globalStyles.btnPrimaryText}>Submit Details</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ContainerComponent>
  );
}

const styles = StyleSheet.create({
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    marginRight: 5,
    padding: 5,
  },
  logoIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchSection: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    backgroundColor: '#fff',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: 12,
    height: 52,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: {
    flex: 1,
    paddingHorizontal: 12,
    fontSize: 15,
    color: colors.textMain,
  },
  micBtn: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  bannerContainer: {
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  addBusinessBanner: {
    backgroundColor: colors.primary,
    borderRadius: 20,
    padding: 24,
    position: 'relative',
    overflow: 'hidden',
  },
  bannerTitle: {
    color: '#fff',
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  bannerSubtitle: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 20,
  },
  bannerBtn: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  bannerBtnText: {
    color: colors.primary,
    fontWeight: 'bold',
    fontSize: 14,
  },
  titleSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 25,
    marginBottom: 15,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 15,
    justifyContent: 'space-between',
  },
  gridItem: {
    width: '31%',
    backgroundColor: 'transparent',
    borderRadius: 0,
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: 'transparent',
    shadowOpacity: 0,
    elevation: 0,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  gridText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMain,
    textAlign: 'center',
  },
  pillContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 20,
  },
  pillItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 8,
  },
  pillText: {
    fontSize: 13,
    color: colors.textMain,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    maxHeight: '90%',
  },
  label: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.textMain,
    marginTop: 15,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 48,
    fontSize: 15,
    color: colors.textMain,
    backgroundColor: colors.background,
  },
  photosContainer: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    marginTop: 5,
  },
  imagesScroll: {
    flexGrow: 0,
  },
  imageWrapper: {
    position: 'relative',
    marginRight: 10,
  },
  uploadedImage: {
    width: 80,
    height: 80,
    borderRadius: 12,
  },
  deleteImgBtn: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadBtn: {
    width: 90,
    height: 80,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
  },
  uploadBtnText: {
    fontSize: 10,
    color: colors.primary,
    fontWeight: 'bold',
    marginTop: 4,
  },
  brochurePreviewContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
    backgroundColor: colors.background,
  },
  brochureNameText: {
    fontSize: 14,
    color: colors.textMain,
    fontWeight: '600',
  },
  deleteBrochureBtn: {
    padding: 8,
  },
});
