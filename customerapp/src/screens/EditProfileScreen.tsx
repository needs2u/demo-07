import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Alert, ActivityIndicator, Platform } from 'react-native';
// expo-image instead of RN's plain Image — real disk/memory caching for the
// remote avatar photo, consistent with the rest of the app's image usage.
import { Image } from 'expo-image';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { downscaleImage } from '../lib/imagePicker';
import { RootStackScreenProps } from '../navigation/types';
import { LucideIcon } from '../components/LucideIcon';
import { useStore } from '../store/useStore';
import { useShallow } from 'zustand/react/shallow';
import { TRANSLATIONS } from '../constants/translations';
import { StatusBar } from 'expo-status-bar';
import { uploadImage, resolveImageUrl } from '../api/client';
import { useResponsive } from '../lib/useResponsive';

export const EditProfileScreen: React.FC<RootStackScreenProps<'EditProfile'>> = ({ navigation }) => {
  const { isTablet, layout } = useResponsive();
  const { user, updateUser, language } = useStore(
    useShallow((state) => ({
      user: state.user,
      updateUser: state.updateUser,
      language: state.language,
    }))
  );
  const t = TRANSLATIONS[language] || TRANSLATIONS.en;

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  // The avatar circle had a camera badge that looked tappable but nothing
  // was wired to it — no picker, no upload, no way to ever set a photo.
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [isLoading, setIsLoading] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  const handlePickAvatar = async () => {
    const pickFromGallery = async () => {
      try {
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: Platform.OS === 'ios',
          aspect: [1, 1],
          quality: 0.7,
        });
        if (!result.canceled && result.assets && result.assets.length > 0) {
          await uploadAndSetAvatar(await downscaleImage(result.assets[0].uri, 0.8, result.assets[0]));
        }
      } catch (error) {
        console.log('Error picking avatar:', error);
      }
    };

    const captureFromCamera = async () => {
      try {
        const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
        if (!permissionResult.granted) {
          Alert.alert('Permission needed', 'Please allow camera access to take a profile photo.');
          return;
        }
        // On Android with high-pixel sensors (50MP/108MP/200MP):
        // 1. Never enable allowsEditing on Android: native UCrop tries to upload the raw
        //    12000x9000 bitmap into an OpenGL texture, which crashes when exceeding GL_MAX_TEXTURE_SIZE.
        // 2. quality: 0.65 avoids allocating 400MB uncompressed raw buffers.
        const result = await ImagePicker.launchCameraAsync({
          cameraType: ImagePicker.CameraType.front,
          allowsEditing: Platform.OS === 'ios',
          aspect: [1, 1],
          quality: 0.65,
        });
        if (!result.canceled && result.assets && result.assets.length > 0) {
          await uploadAndSetAvatar(await downscaleImage(result.assets[0].uri, 0.8, result.assets[0]));
        } else if (Platform.OS === 'android') {
          const pending = await ImagePicker.getPendingResultAsync();
          if (pending && 'canceled' in pending && !pending.canceled && pending.assets && pending.assets.length > 0) {
            await uploadAndSetAvatar(await downscaleImage(pending.assets[0].uri, 0.8, pending.assets[0]));
          }
        }
      } catch (error) {
        console.log('Error capturing avatar:', error);
        Alert.alert('Camera Error', 'Could not open camera. Please try again or select from gallery.');
      }
    };

    Alert.alert(
      'Update Profile Photo',
      'Take a new photo or choose one from your gallery',
      [
        { text: 'Take Photo', onPress: captureFromCamera },
        { text: 'Choose from Gallery', onPress: pickFromGallery },
        { text: 'Cancel', style: 'cancel' },
      ],
      { cancelable: true }
    );
  };

  const uploadAndSetAvatar = async (localUri: string) => {
    setIsUploadingAvatar(true);
    try {
      const uploadedUrl = await uploadImage(localUri);
      setAvatar(uploadedUrl);
    } catch (error) {
      console.log('Avatar upload failed:', error);
      Alert.alert('Upload Failed', 'Could not upload your photo. Please try again.');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Name cannot be empty');
      return;
    }

    setIsLoading(true);
    try {
      await updateUser({ name, email, phone, avatar });
      Alert.alert('Success', 'Profile updated successfully!');
      navigation.goBack();
    } catch (error: any) {
      Alert.alert('Update Failed', error.response?.data?.message || 'Something went wrong');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar style="dark" />
      
      {/* Header */}
      <View className="flex-row items-center px-5 py-4 border-b border-slate-100" style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}>
        <TouchableOpacity onPress={() => navigation.goBack()} className="mr-4 p-2 -ml-2 rounded-full active:bg-slate-50">
          <LucideIcon name="ArrowLeft" size={24} color="#1e293b" />
        </TouchableOpacity>
        <Text className="text-slate-800 font-extrabold text-lg flex-1">Edit Profile</Text>
      </View>

      <KeyboardAwareScrollView
        className="flex-1 px-5 pt-6"
        style={isTablet ? { width: layout.maxContentWidth, alignSelf: 'center' } : undefined}
        enableOnAndroid
        keyboardShouldPersistTaps="handled"
        extraScrollHeight={20}
      >
        <View className="items-center mb-8">
          <TouchableOpacity
            onPress={handlePickAvatar}
            disabled={isUploadingAvatar}
            className="bg-primary-50 w-24 h-24 rounded-full items-center justify-center border border-[#083281] shadow-inner relative"
          >
            {isUploadingAvatar ? (
              <ActivityIndicator color="#063970" size="small" />
            ) : avatar ? (
              <Image source={{ uri: resolveImageUrl(avatar) || undefined }} className="w-24 h-24 rounded-full" />
            ) : (
              <LucideIcon name="User" size={40} color="#063970" />
            )}
            <View className="absolute bottom-0 right-0 bg-primary-brand w-8 h-8 rounded-full items-center justify-center border-2 border-white">
              <LucideIcon name="Camera" size={14} color="#ffffff" />
            </View>
          </TouchableOpacity>
        </View>

        <View className="space-y-4">
          <Text className="text-slate-800 font-extrabold text-sm mb-2 px-1">Editable Details</Text>
          {/* Name Field */}
          <View>
            <Text className="text-slate-500 font-bold text-xs mb-1.5 ml-1">Full Name</Text>
            <View className="flex-row items-center bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3">
              <LucideIcon name="User" size={18} color="#94a3b8" className="mr-3" />
              <TextInput 
                value={name}
                onChangeText={setName}
                placeholder="Enter your full name"
                className="flex-1 text-slate-800 font-semibold text-sm p-0"
              />
            </View>
          </View>

          {/* Email Field */}
          <View>
            <Text className="text-slate-500 font-bold text-xs mb-1.5 ml-1">Email Address</Text>
            <View className="flex-row items-center bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3">
              <LucideIcon name="Mail" size={18} color="#94a3b8" className="mr-3" />
              <TextInput 
                value={email}
                onChangeText={setEmail}
                placeholder="Enter your email"
                keyboardType="email-address"
                autoCapitalize="none"
                className="flex-1 text-slate-800 font-semibold text-sm p-0"
              />
            </View>
          </View>

          {/* Phone Field */}
          <View>
            <Text className="text-slate-500 font-bold text-xs mb-1.5 ml-1">Phone Number</Text>
            <View className="flex-row items-center bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3">
              <LucideIcon name="Phone" size={18} color="#94a3b8" className="mr-3" />
              <TextInput 
                value={phone}
                onChangeText={setPhone}
                placeholder="Enter your phone number"
                keyboardType="phone-pad"
                className="flex-1 text-slate-800 font-semibold text-sm p-0"
              />
            </View>
            <Text className="text-slate-400 text-[10px] ml-1 mt-1 font-medium">
              We may need to verify this number via OTP if you change it.
            </Text>
          </View>
        </View>

        {/* Security & Password */}
        <View className="mt-6">
          <Text className="text-slate-800 font-extrabold text-sm mb-2 px-1">Security & Password</Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('ChangePassword')}
            className="flex-row items-center justify-between bg-violet-50/60 border border-violet-100 rounded-2xl p-4 active:scale-[0.99]"
          >
            <View className="flex-row items-center flex-1 mr-3">
              <View className="bg-white p-2.5 rounded-full mr-3 shadow-sm border border-violet-100">
                <LucideIcon name="Lock" size={18} color="#7c3aed" />
              </View>
              <View className="flex-1">
                <Text className="text-slate-900 font-extrabold text-sm">Change Password</Text>
                <Text className="text-slate-500 font-medium text-xs mt-0.5">Update password with OTP verification</Text>
              </View>
            </View>
            <LucideIcon name="ChevronRight" size={16} color="#7c3aed" />
          </TouchableOpacity>
        </View>

        {/* Read-Only Fields */}
        <View className="mt-8 space-y-4 pb-4">
          <Text className="text-slate-800 font-extrabold text-sm mb-2 px-1">Account Information</Text>
          
          <View className="flex-row items-center justify-between bg-slate-50 border border-slate-100 rounded-2xl p-4">
            <View className="flex-row items-center">
              <View className="bg-white p-2 rounded-full mr-3 shadow-sm border border-slate-100">
                <LucideIcon name="Shield" size={16} color="#64748b" />
              </View>
              <Text className="text-slate-600 font-bold text-xs">Account Role</Text>
            </View>
            <Text className="text-slate-800 font-extrabold text-sm capitalize">{user?.role || 'Customer'}</Text>
          </View>

          <View className="flex-row items-center justify-between bg-slate-50 border border-slate-100 rounded-2xl p-4">
            <View className="flex-row items-center">
              <View className="bg-white p-2 rounded-full mr-3 shadow-sm border border-slate-100">
                <LucideIcon name="Wallet" size={16} color="#64748b" />
              </View>
              <Text className="text-slate-600 font-bold text-xs">Wallet Balance</Text>
            </View>
            <Text className="text-slate-800 font-extrabold text-sm">₹{Number(user?.walletBalance || 0).toFixed(2)}</Text>
          </View>

          <View className="flex-row items-center justify-between bg-slate-50 border border-slate-100 rounded-2xl p-4">
            <View className="flex-row items-center">
              <View className="bg-white p-2 rounded-full mr-3 shadow-sm border border-slate-100">
                <LucideIcon name="Calendar" size={16} color="#64748b" />
              </View>
              <Text className="text-slate-600 font-bold text-xs">Member Since</Text>
            </View>
            <Text className="text-slate-800 font-extrabold text-sm">
              {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'Recently'}
            </Text>
          </View>
        </View>

        <View className="mt-6 mb-12">
          <TouchableOpacity 
            onPress={handleSave}
            disabled={isLoading}
            className={`w-full py-4 rounded-xl items-center shadow-md ${isLoading ? 'bg-[#083281]' : 'bg-primary-brand active:bg-primary-700'}`}
          >
            {isLoading ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Text className="text-white font-bold text-base">Save Changes</Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
};

export default EditProfileScreen;
