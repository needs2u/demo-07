import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, ActivityIndicator, Platform } from 'react-native';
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
import { StatusBar } from 'expo-status-bar';
import { uploadImage, resolveImageUrl } from '../api/client';
import { useResponsive } from '../lib/useResponsive';
import { BackButton } from '../components/BackButton';

export const EditProfileScreen: React.FC<RootStackScreenProps<'EditProfile'>> = ({ navigation }) => {
  const { isTablet, layout } = useResponsive();
  const { user, updateUser, sendPhoneChangeOtp, confirmPhoneChange } = useStore(
    useShallow((state) => ({
      user: state.user,
      updateUser: state.updateUser,
      sendPhoneChangeOtp: state.sendPhoneChangeOtp,
      confirmPhoneChange: state.confirmPhoneChange,
      language: state.language,
    }))
  );

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  // The avatar circle had a camera badge that looked tappable but nothing
  // was wired to it — no picker, no upload, no way to ever set a photo.
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [isLoading, setIsLoading] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  // A new mobile number is changed only with the code sent to it by SMS: it
  // is the number the account signs in with.
  const digitsOf = (value: string | null | undefined) => String(value || '').replace(/\D/g, '').slice(-10);
  const phoneChanged = digitsOf(phone) !== digitsOf(user?.phone);
  const [phoneCode, setPhoneCode] = useState('');
  const [phoneCodeSentTo, setPhoneCodeSentTo] = useState<string | null>(null);
  const [isSendingPhoneCode, setIsSendingPhoneCode] = useState(false);
  const [isVerifyingPhoneCode, setIsVerifyingPhoneCode] = useState(false);
  const [phoneCodeResendIn, setPhoneCodeResendIn] = useState(0);
  const [phoneCodeError, setPhoneCodeError] = useState('');
  const codeSentForThisNumber = !!phoneCodeSentTo && phoneCodeSentTo === digitsOf(phone);

  useEffect(() => {
    if (phoneCodeResendIn <= 0) return;
    const timer = setTimeout(() => setPhoneCodeResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [phoneCodeResendIn]);

  const handleSendPhoneCode = async () => {
    if (digitsOf(phone).length !== 10) {
      setPhoneCodeError('Enter a valid 10-digit mobile number.');
      return;
    }
    setIsSendingPhoneCode(true);
    setPhoneCodeError('');
    try {
      await sendPhoneChangeOtp(phone);
      setPhoneCodeSentTo(digitsOf(phone));
      setPhoneCode('');
      setPhoneCodeResendIn(30);
    } catch (error: any) {
      setPhoneCodeError(error.response?.data?.message || 'Could not send the code. Please try again.');
    } finally {
      setIsSendingPhoneCode(false);
    }
  };

  const handleVerifyPhoneCode = async () => {
    if (phoneCode.trim().length !== 6) {
      setPhoneCodeError('Enter the 6-digit code.');
      return;
    }
    setIsVerifyingPhoneCode(true);
    setPhoneCodeError('');
    try {
      await confirmPhoneChange(phone, phoneCode.trim());
      setPhoneCodeSentTo(null);
      setPhoneCode('');
      Alert.alert('Number Changed', `Your mobile number is now +91 ${digitsOf(phone)}.`);
    } catch (error: any) {
      setPhoneCodeError(error.response?.data?.message || 'Could not check the code. Please try again.');
    } finally {
      setIsVerifyingPhoneCode(false);
    }
  };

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

    if (phoneChanged) {
      Alert.alert(
        'Verify Your New Number',
        'Send a code to your new mobile number and enter it to change your number, or put back your current number.'
      );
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
        <BackButton onPress={() => navigation.goBack()} style={{ marginRight: 16 }} />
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
            {!phoneChanged ? (
              <Text className="text-slate-400 text-[10px] ml-1 mt-1 font-medium">
                To change your number, type the new one. We'll send it a code to verify it.
              </Text>
            ) : !codeSentForThisNumber ? (
              <TouchableOpacity
                onPress={handleSendPhoneCode}
                disabled={isSendingPhoneCode}
                className="mt-2 bg-[#083281]/5 border border-[#083281]/25 rounded-xl py-2.5 items-center active:scale-[0.99]"
              >
                {isSendingPhoneCode ? (
                  <ActivityIndicator color="#083281" size="small" />
                ) : (
                  <Text className="text-[#083281] font-bold text-xs">Send code to verify this number</Text>
                )}
              </TouchableOpacity>
            ) : (
              <View className="mt-2">
                <Text className="text-slate-500 text-[11px] ml-1 mb-1.5 font-medium">
                  Enter the 6-digit code sent by SMS to +91 {digitsOf(phone)}
                </Text>
                <View className="flex-row items-center">
                  <View className="flex-1 flex-row items-center bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 mr-2">
                    <LucideIcon name="ShieldCheck" size={18} color="#94a3b8" className="mr-3" />
                    <TextInput
                      value={phoneCode}
                      onChangeText={(value) => {
                        setPhoneCode(value.replace(/\D/g, '').slice(0, 6));
                        setPhoneCodeError('');
                      }}
                      placeholder="6-digit code"
                      keyboardType="number-pad"
                      maxLength={6}
                      editable={!isVerifyingPhoneCode}
                      className="flex-1 text-slate-800 font-semibold text-sm p-0"
                    />
                  </View>
                  <TouchableOpacity
                    onPress={handleVerifyPhoneCode}
                    disabled={isVerifyingPhoneCode}
                    className="bg-primary-brand rounded-2xl px-4 py-3 items-center justify-center active:bg-primary-700"
                  >
                    {isVerifyingPhoneCode ? (
                      <ActivityIndicator color="#ffffff" size="small" />
                    ) : (
                      <Text className="text-white font-bold text-xs">Verify</Text>
                    )}
                  </TouchableOpacity>
                </View>
                <TouchableOpacity onPress={handleSendPhoneCode} disabled={phoneCodeResendIn > 0 || isSendingPhoneCode} className="mt-1.5 ml-1 self-start">
                  <Text className={`text-[11px] font-bold ${phoneCodeResendIn > 0 ? 'text-slate-400' : 'text-[#083281]'}`}>
                    {phoneCodeResendIn > 0 ? `Resend code in ${phoneCodeResendIn}s` : 'Resend code'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
            {phoneCodeError ? (
              <Text className="text-red-500 text-[11px] ml-1 mt-1 font-semibold">{phoneCodeError}</Text>
            ) : null}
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
